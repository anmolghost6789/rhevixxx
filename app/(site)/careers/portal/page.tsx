import type { Metadata } from "next";
import Link from "@/components/SmartLink";
import { PageHero } from "@/components/PageHero";
import { PendingButton } from "@/components/careers/PendingButton";
import { StageTrack, StatusPill, Timeline } from "@/components/careers/PortalParts";
import { ArrowRight, Calendar, CheckCircle, FileText } from "@/components/Icons";
import { site } from "@/content/site";
import { candidateLookup, candidateSignOut, verifyCandidateToken } from "@/lib/talent/actions";
import { getCandidateEmail } from "@/lib/talent/auth";
import { emailConfigured } from "@/lib/talent/email";
import { readStore } from "@/lib/talent/store";
import { INTERVIEW_LABEL, stageName } from "@/lib/talent/types";
import { formatDate, formatDateTime, reference } from "@/lib/talent/utils";

// Shows the signed-in candidate's live applications.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Candidate portal", description: "Track your Rhevix application, see your interview schedule and read every update.", robots: { index: false } };

type Search = { applied?: string; duplicate?: string; error?: string; sent?: string; token?: string; link?: string };

const NOTICES: Record<string, { tone: "ok" | "warn" | "err"; text: string }> = {
  applied: { tone: "ok", text: "Application received. Track your status and upcoming interviews below." },
  duplicate: { tone: "ok", text: "You already have a live application for this role. Verify your email below to view its status." },
};

export default async function PortalPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const store = await readStore();
  const email = await getCandidateEmail();
  const applications = email ? store.applications.filter((a) => a.email.toLowerCase() === email.toLowerCase()) : [];
  const key = sp.applied ? "applied" : sp.duplicate ? "duplicate" : null;
  const notice = key ? NOTICES[key] : null;
  const signedIn = applications.length > 0 && email;
  const pendingToken = !signedIn && sp.token ? sp.token : null;
  const demoLink =
    sp.sent === "1" && sp.link && !emailConfigured() && process.env.VERCEL_ENV !== "production"
      ? (() => {
          try {
            const parsed = new URL(sp.link, "http://localhost:3000");
            return parsed.pathname === "/careers/portal" && parsed.searchParams.has("token")
              ? `${parsed.pathname}${parsed.search}`
              : null;
          } catch {
            return null;
          }
        })()
      : null;

  return (
    <>
      <PageHero crumbs={[{ label: "Careers", href: "/careers" }, { label: "Candidate portal", href: "/careers/portal" }]} eyebrow="Candidate portal"
        title={signedIn ? "Your applications." : "Track your application."}
        intro={signedIn ? "Your stage, your interview schedule and every update, in one place." : "See your stage, your interview schedule and every update via a one-time email link."}>
        {signedIn && (
          <form action={candidateSignOut} className="portal-who">
            <span>Signed in as <b>{email}</b></span>
            <button type="submit" className="link-btn">Sign out</button>
          </form>
        )}
      </PageHero>

      <section className="section-sm surface">
        <div className="wrap">
          {notice && <p className={`notice ${notice.tone}`} role="status"><CheckCircle /> {notice.text}</p>}

          {pendingToken ? (
            <div className="split">
              <div className="reveal">
                <span className="label">Confirm sign-in</span>
                <h2 className="h3" style={{ marginTop: 16 }}>One click to open your applications.</h2>
                <p className="body-lg" style={{ marginTop: 14 }}>This link works once and expires after 30 minutes.</p>
              </div>
              <form action={verifyCandidateToken} className="card form portal-lookup">
                <input type="hidden" name="token" value={pendingToken} />
                <div className="form-foot"><PendingButton pendingLabel="Verifying…">Open my applications</PendingButton></div>
              </form>
            </div>
          ) : !signedIn ? (
            <div className="split">
              <div className="reveal">
                <span className="label">Find your application</span>
                <h2 className="h3" style={{ marginTop: 16 }}>Enter the email you applied with.</h2>
                <p className="body-lg" style={{ marginTop: 14 }}>We will email you a one-time sign-in link to protect your personal details and resume.</p>
                <p className="body" style={{ marginTop: 22 }}>Have not applied yet? <Link className="link-arrow" href="/careers#roles">Browse open roles <ArrowRight /></Link></p>
              </div>
              <form action={candidateLookup} className="card form portal-lookup">
                {sp.sent === "1" && (
                  <p className="notice ok full" role="status">
                    <CheckCircle /> If an application uses that email, a one-time sign-in link has been sent.
                  </p>
                )}
                {demoLink && (
                  <p className="notice warn full" role="status">
                    Email is not configured locally. <Link href={demoLink}>Open the verification link</Link> to test the portal.
                  </p>
                )}
                {sp.error === "token" && <p className="notice err full" role="alert">That sign-in link is invalid or has expired. Request a new one below.</p>}
                <div className="field full"><label htmlFor="pl-email">Email <i>*</i></label><input id="pl-email" name="email" type="email" autoComplete="email" required /></div>
                <div className="form-foot"><PendingButton pendingLabel="Sending…">Email me a sign-in link</PendingButton></div>
              </form>
            </div>
          ) : (
            <div className="portal-list">
              {applications.map((app) => {
                const job = store.jobs.find((j) => j.id === app.jobId);
                const events = store.events.filter((e) => e.applicationId === app.id);
                const current = store.interviews.filter((i) => i.applicationId === app.id && i.stage === app.stage).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
                const scheduled = current?.status === "scheduled" ? current : null;
                const statusLine = app.status === "selected" ? "All stages complete. The talent team will contact you with next steps."
                  : app.status === "rejected" ? "This application is closed. Thank you for the time you gave us."
                  : app.status === "hold" ? "The team is reviewing your application. You do not need to do anything."
                  : `Current stage: ${stageName(app.stage)}`;
                const waiting = !current ? "Your application is with the hiring team. We will email you at the next step."
                  : current.status === "awaiting_slots" || current.status === "awaiting_candidate" ? "Our hiring team is scheduling your interview. You will get an email with the date, time and calendar invite."
                  : current.status === "completed" ? "Feedback is in. You will hear about the next step by email."
                  : `${stageName(app.stage)} · ${INTERVIEW_LABEL[current.status]}`;

                return (
                  <article key={app.id} className="card portal-app">
                    <header className="portal-head">
                      <div>
                        <span className="mono">Applied {formatDate(app.createdAt)} · Ref {reference(app.id)}</span>
                        <h2>{job ? <Link href={`/careers/${job.id}`}>{job.title}</Link> : "Role"}</h2>
                      </div>
                      <StatusPill status={app.status} />
                    </header>
                    <StageTrack stage={app.stage} status={app.status} />
                    <p className="body portal-status">{statusLine}</p>

                    <div className="portal-body">
                      <div>
                        {scheduled && (
                          <div className="action-box">
                            <h3><Calendar /> Next interview</h3>
                            <p className="statement-sm">{formatDateTime(scheduled.scheduledFor!)}</p>
                            <p className="body">{stageName(app.stage)} · video call · {scheduled.durationMinutes ?? 45} minutes. The invite with the meeting link is in your inbox. If this time does not work, reply to that email and we will find another.</p>
                          </div>
                        )}
                        {!scheduled && app.status === "active" && <div className="action-box muted"><p className="body">{waiting}</p></div>}

                        <h3 className="group-title" style={{ marginTop: 28 }}>Activity</h3>
                        <Timeline events={events} />
                      </div>

                      <aside className="portal-aside">
                        <a className="resume-link" href={`/api/resume/${app.id}`}><FileText /><span>{app.resumeName}</span><b>View</b></a>
                        <div className="aside-card muted card">
                          <h2>Need help?</h2>
                          <p className="body">Write to <a href={`mailto:${site.careersEmail}`}>{site.careersEmail}</a> and quote {reference(app.id)}.</p>
                        </div>
                      </aside>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
