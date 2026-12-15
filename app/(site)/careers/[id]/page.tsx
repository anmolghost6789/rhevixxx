import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "@/components/SmartLink";
import { abs, breadcrumbLd, JsonLd, pageMeta } from "@/lib/seo";
import { site } from "@/content/site";
import { StageList } from "@/components/careers/StageList";
import { ArrowRight, MapPin } from "@/components/Icons";
import { getJob, getJobs, portalUrl, type Job } from "@/lib/talent/careers";

// Roles change whenever HR publishes or closes one in /talent/hr.
export const dynamic = "force-dynamic";
import { CheckList, LinkCard } from "@/lib/ui";

type Props = { params: Promise<{ id: string }> };

async function load(id: string) {
  try { return { data: await getJob(id), down: false }; }
  catch (err) { console.error("[careers]", err); return { data: null, down: true }; }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { data } = await load((await params).id);
  if (!data) return { title: "Careers", robots: { index: false } };
  const { job } = data;
  return pageMeta({ title: `${job.title}, ${job.team}`, description: `${job.summary} ${job.location} · ${job.mode} · ${job.employment}.`, path: `/careers/${job.id}` });
}

function jobPostingLd(job: Job) {
  const [city, ...rest] = job.location.split(",").map((s) => s.trim());
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: [`<p>${job.summary}</p>`, `<h3>What you will do</h3><ul>${job.responsibilities.map((r) => `<li>${r}</li>`).join("")}</ul>`,
      `<h3>What we look for</h3><ul>${job.requirements.map((r) => `<li>${r}</li>`).join("")}</ul>`].join(""),
    datePosted: job.createdAt,
    employmentType: job.employment === "Contract" ? "CONTRACTOR" : "FULL_TIME",
    hiringOrganization: { "@type": "Organization", name: site.name, sameAs: site.url, logo: abs("/brand/rhevix-logo.png") },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: city, addressCountry: rest.join(", ") || undefined } },
    ...(job.mode === "Remote" ? { jobLocationType: "TELECOMMUTE" } : {}),
    directApply: true,
    url: abs(`/careers/${job.id}`),
  };
}

export default async function JobPage({ params }: Props) {
  const { id } = await params;
  const { data, down } = await load(id);

  if (down) {
    return (
      <section className="page-hero"><div className="wrap">
        <span className="label">Careers</span>
        <h1 className="h1-page" style={{ marginTop: 18 }}>This role is taking a moment to load.</h1>
        <p className="body-lg">Please refresh the page in a minute. If it keeps happening, write to {site.careersEmail}.</p>
        <div className="btn-row"><Link className="btn btn-brand btn-lg" href="/careers">All open roles <ArrowRight className="arr" /></Link></div>
      </div></section>
    );
  }
  if (!data) notFound();

  const { job, stages } = data;
  const portal = portalUrl();
  const others = (await getJobs()).jobs.filter((j) => j.id !== job.id).slice(0, 3);
  const crumbs = [{ label: "Careers", href: "/careers" }, { label: job.title, href: `/careers/${job.id}` }];

  return (
    <>
      <JsonLd data={[jobPostingLd(job), breadcrumbLd(crumbs)]} />
      <section className="page-hero">
        <div className="wrap">
          <nav aria-label="Breadcrumb"><ol className="crumbs"><li><Link href="/">Home</Link></li><li><Link href="/careers">Careers</Link></li><li><span aria-current="page">{job.title}</span></li></ol></nav>
          <span className="label">{job.team}</span>
          <h1 className="h1-page" style={{ marginTop: 18, maxWidth: "20ch" }}>{job.title}</h1>
          <p className="job-meta"><span><MapPin /> {job.location}</span><span>{job.mode}</span><span>{job.employment}</span><span>{job.experience}</span></p>
        </div>
      </section>

      <section className="section-sm" style={{ paddingTop: 0 }}>
        <div className="wrap job-layout">
          <article className="job-body">
            <p className="statement">{job.summary}</p>
            {job.responsibilities.length > 0 && <><h2 className="h3">What you will do</h2><CheckList items={job.responsibilities} /></>}
            {job.requirements.length > 0 && <><h2 className="h3">What we look for</h2><CheckList items={job.requirements} /></>}
            <h2 className="h3">The interview process</h2>
            <p className="body">Four stages, each a video call. Our hiring team schedules every interview with you, and you get the outcome by email after each one.</p>
            <StageList stages={stages} compact />
          </article>

          <aside className="job-aside">
            <div className="card aside-card">
              <h2>Apply for this role</h2>
              <p className="body">A detailed application that takes about five minutes. No account needed.</p>
              <Link className="btn btn-brand btn-md" href={`/careers/${job.id}/apply`}>Start application <ArrowRight className="arr" /></Link>
              <span className="mono">PDF or DOCX, up to 4 MB</span>
            </div>
            {portal && (
              <div className="card aside-card muted">
                <h2>Already applied?</h2>
                <p className="body">See your stage, your interview schedule and every update.</p>
                <Link className="link-arrow" href={portal}>Open candidate portal <ArrowRight /></Link>
              </div>
            )}
          </aside>
        </div>
      </section>

      {others.length > 0 && (
        <section className="section-sm surface">
          <div className="wrap">
            <div className="row-head"><h2 className="h3">Other open roles</h2><Link className="link-arrow" href="/careers#roles">See all <ArrowRight /></Link></div>
            <div className="grid-3" style={{ marginTop: 28 }}>
              {others.map((j) => <LinkCard key={j.id} href={`/careers/${j.id}`} eyebrow={`${j.team} · ${j.location}`} title={j.title} body={j.summary} cta="View role" />)}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
