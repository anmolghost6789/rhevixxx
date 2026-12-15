import type { Metadata } from "next";
import Link from "@/components/SmartLink";
import { pageMeta } from "@/lib/seo";
import { PageHero } from "@/components/PageHero";
import { LeadForm } from "@/components/LeadForm";
import { RoleList } from "@/components/careers/RoleList";
import { StageList } from "@/components/careers/StageList";
import { ArrowRight, Calendar, Shield, Users } from "@/components/Icons";
import { getJobs, portalUrl } from "@/lib/talent/careers";

// Roles change whenever HR publishes or closes one in /talent/hr.
export const dynamic = "force-dynamic";
import { HeroArt, LinkCard } from "@/lib/ui";

export const metadata: Metadata = pageMeta({ title: "Careers", description: "Careers at Rhevix: open roles in AI engineering, data and consulting, and a four-stage hiring process that respects your time.", path: "/careers" });

const VALUES = [
  { icon: Shield, title: "Production, not prototypes", body: "Our systems run inside banks, insurers and health platforms. Quality is the job, not a phase at the end." },
  { icon: Users, title: "Small teams, real ownership", body: "Engineers talk to clients, shape the design and stay with the system after launch." },
  { icon: Calendar, title: "Hiring that respects your time", body: "Four stages, one conversation each. After every stage you get an email with the outcome and the next step." },
];

export default async function CareersPage() {
  const { status, jobs, stages } = await getJobs();
  const portal = portalUrl();
  const teams = new Set(jobs.map((j) => j.team));
  const cities = [...new Set(jobs.map((j) => j.location.split(",")[0].trim()))];

  return (
    <>
      <PageHero crumbs={[{ label: "Careers", href: "/careers" }]} eyebrow="Careers" title="Build AI systems that enterprises can trust."
        intro="Rhevix designs, builds and runs production AI for regulated enterprises. You will work close to the client, on systems people depend on, with a team that reviews its own work.">
        <div className="btn-row">
          <Link className="btn btn-brand btn-lg" href="#roles">See open roles <ArrowRight className="arr" /></Link>
          <Link className="btn btn-outline btn-lg" href={portal}>Track an application</Link>
        </div>
        {jobs.length > 0 && (
          <dl className="career-stats">
            <div><dt>Open roles</dt><dd>{jobs.length}</dd></div>
            <div><dt>Teams hiring</dt><dd>{teams.size}</dd></div>
            <div><dt>Locations</dt><dd className="small">{cities.join(" · ")}</dd></div>
          </dl>
        )}
      </PageHero>
      <HeroArt variant={0} />

      <section className="section" id="roles">
        <div className="wrap">
          <div className="row-head" style={{ marginBottom: 32 }}>
            <div className="section-head reveal" style={{ marginBottom: 0 }}>
              <span className="label">Open roles</span>
              <h2 className="h2">{jobs.length ? "Current openings." : "We are always glad to meet great people."}</h2>
            </div>
            {jobs.length > 0 && <p className="body">Apply online with your resume. It takes about five minutes.</p>}
          </div>
          {jobs.length > 0 ? <RoleList jobs={jobs.map(({ id, title, team, location, mode, employment, experience, summary }) => ({ id, title, team, location, mode, employment, experience, summary }))} /> : (
            <div className="card empty-card">
              <p className="body-lg">{status === "error"
                ? "We could not load open roles just now. Please refresh in a moment, or introduce yourself below."
                : "There are no advertised roles right now. If you are an exceptional engineer, consultant or specialist, send us a note and we will keep you in mind."}</p>
              <Link className="link-arrow" href="#apply">Introduce yourself <ArrowRight /></Link>
            </div>
          )}
        </div>
      </section>

      <section className="section surface">
        <div className="wrap">
          <div className="section-head reveal">
            <span className="label">How hiring works</span>
            <h2 className="h2">Four stages. You always know what comes next.</h2>
            <p className="body-lg">Every interview is a video call with the person you would work with. Our hiring team schedules each one and the calendar invite arrives by email. You can follow every step in the candidate portal.</p>
          </div>
          <StageList stages={stages} />
          <div className="row-head stage-foot">
            <p className="body">After each stage you receive an email with the outcome. If the team moves ahead, the next interview is ready to schedule in the same portal.</p>
            <Link className="link-arrow" href={portal}>Open the candidate portal <ArrowRight /></Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head reveal"><span className="label">Why Rhevix</span><h2 className="h2">Work that has to hold up.</h2></div>
          <div className="grid-3">
            {VALUES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="card icon-card reveal"><span className="ico"><Icon /></span><h3>{title}</h3><p className="body">{body}</p></div>
            ))}
          </div>
          <div className="grid-3" style={{ marginTop: 18 }}>
            <LinkCard href="/life-at-rhevix" eyebrow="Culture" title="Life at Rhevix" body="How we work and what we value." />
            <LinkCard href="/experts" eyebrow="Flexible work" title="Join the expert network" body="Project-based work for senior specialists." />
            <LinkCard href="/about" eyebrow="Company" title="About Rhevix" body="Our method and our values." />
          </div>
        </div>
      </section>

      <section className="section surface" id="apply">
        <div className="wrap split">
          <div className="reveal">
            <span className="label">General application</span>
            <h2 className="h2" style={{ marginTop: 16 }}>No role that fits? Introduce yourself.</h2>
            <p className="body-lg" style={{ marginTop: 16 }}>Tell us about your experience and the kind of work you want to do. We keep strong profiles on file and reach out when a role opens.</p>
          </div>
          <div className="reveal"><LeadForm kind="careers" /></div>
        </div>
      </section>
    </>
  );
}
