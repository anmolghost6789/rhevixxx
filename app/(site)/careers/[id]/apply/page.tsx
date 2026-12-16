import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/SmartLink";
import { site } from "@/content/site";
import { ApplyForm } from "@/components/careers/ApplyForm";
import { MapPin } from "@/components/Icons";
import { getJob, portalUrl } from "@/lib/talent/careers";
import { emailConfigured } from "@/lib/talent/email";

// Roles change whenever HR publishes or closes one in /talent/hr.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  try { return { data: await getJob(id), down: false }; }
  catch (err) { console.error("[careers]", err); return { data: null, down: true }; }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await load((await params).id);
  return { title: data ? `Apply: ${data.job.title}` : "Apply", robots: { index: false } };
}

const NEXT_STEPS = [
  "You get a confirmation email straight away.",
  "The hiring team reviews your profile against the role.",
  "If you are shortlisted, we schedule your interview and email you the date, time and video link.",
  "Feedback after each stage decides the next one. You hear the outcome every time.",
];

export default async function ApplyPage({ params }: Props) {
  const { id } = await params;
  const { data, down } = await load(id);
  if (down) {
    return (
      <section className="page-hero"><div className="wrap">
        <h1 className="h1-page">Applications are briefly unavailable.</h1>
        <p className="body-lg">Please try again in a minute. If it keeps happening, write to {site.careersEmail}.</p>
      </div></section>
    );
  }
  if (!data) notFound();
  const { job } = data;
  const portal = portalUrl();

  return (
    <>
      <section className="page-hero" style={{ paddingBottom: 40 }}>
        <div className="wrap">
          <nav aria-label="Breadcrumb"><ol className="crumbs"><li><Link href="/">Home</Link></li><li><Link href="/careers">Careers</Link></li><li><Link href={`/careers/${job.id}`}>{job.title}</Link></li><li><span aria-current="page">Apply</span></li></ol></nav>
          <span className="label">Application</span>
          <h1 className="h1-page" style={{ marginTop: 18, fontSize: "clamp(34px, 4.4vw, 56px)" }}>{job.title}</h1>
          <p className="job-meta"><span>{job.team}</span><span><MapPin /> {job.location}</span><span>{job.mode}</span><span>{job.employment}</span></p>
        </div>
      </section>

      <section className="section-sm surface">
        <div className="wrap job-layout">
          <ApplyForm jobId={job.id} jobTitle={job.title} portal={portal} emailReady={emailConfigured()} />
          <aside className="job-aside">
            <div className="card aside-card">
              <h2>What happens next</h2>
              <ol className="steps-list">{NEXT_STEPS.map((s, i) => <li key={i}><b>{i + 1}</b><span>{s}</span></li>)}</ol>
            </div>
            <div className="card aside-card dark">
              <h2>Your data stays private</h2>
              <p>Your resume is stored privately and shared only with HR and the interviewers assigned to your application.</p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
