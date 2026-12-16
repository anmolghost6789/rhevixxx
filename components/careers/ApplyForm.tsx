"use client";
import Link from "@/components/SmartLink";
import { useRef, useState } from "react";
import { ArrowRight, CheckCircle, FileText, Upload } from "@/components/Icons";

const MAX_BYTES = 4 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.rtf";

type Status = { msg: string; error?: boolean; portal?: string | null } | null;

const fmtSize = (b: number) => (b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/** Detailed application for one role. Posts to /api/careers/[id]/apply, which adds it to the hiring pipeline. */
export function ApplyForm({ jobId, jobTitle, portal, emailReady = true }: { jobId: string; jobTitle: string; portal: string | null; emailReady?: boolean }) {
  const [status, setStatus] = useState<Status>(null);
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState<{ email: string; portal: string | null } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  function pick(f: File | null) {
    setStatus(null);
    if (f && !/\.(pdf|docx?|rtf)$/i.test(f.name)) { setStatus({ msg: "Use a PDF, DOC, DOCX or RTF file.", error: true }); setFile(null); return; }
    if (f && f.size > MAX_BYTES) { setStatus({ msg: "The resume is larger than 4 MB. Upload a smaller file.", error: true }); setFile(null); return; }
    setFile(f);
  }

  function onDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault(); setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (!f || !fileInput.current) return;
    const dt = new DataTransfer(); dt.items.add(f); fileInput.current.files = dt.files;
    pick(f);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); setStatus({ msg: "Please complete the required fields.", error: true }); return; }
    if (!file) { setStatus({ msg: "Attach your resume before you submit.", error: true }); return; }
    setSending(true); setStatus(null);
    try {
      const data = new FormData(form);
      const res = await fetch(`/api/careers/${encodeURIComponent(jobId)}/apply`, { method: "POST", body: data });
      const json = (await res.json().catch(() => ({}))) as { error?: string; code?: string; portal?: string | null };
      if (!res.ok) { setStatus({ msg: json.error || "Your application could not be sent. Please try again.", error: true, portal: json.code === "duplicate" ? json.portal : null }); return; }
      setDone({ email: String(data.get("email") || ""), portal: json.portal ?? portal });
    } catch {
      setStatus({ msg: "Your application could not be sent. Check your connection and try again.", error: true });
    } finally { setSending(false); }
  }

  if (done) {
    return (
      <div className="card form-success" role="status">
        <span className="ico"><CheckCircle /></span>
        <h2 className="h3">Application received.</h2>
        <p className="body-lg">Thank you for applying for {jobTitle}. {emailReady ? <>A confirmation email is on its way to <b>{done.email}</b>.</> : <>Your application for <b>{done.email}</b> has been saved.</>}</p>
        <p className="body">Next, the hiring team reviews your profile. If you are shortlisted, we schedule your first interview and email you the date, time and calendar invite.</p>
        <div className="btn-row">
          {done.portal && <Link className="btn btn-brand btn-md" href={done.portal}>Open candidate portal <ArrowRight className="arr" /></Link>}
          <Link className="btn btn-outline btn-md" href="/careers#roles">See other roles</Link>
        </div>
      </div>
    );
  }

  const opt = (list: string[]) => list.map((o) => <option key={o}>{o}</option>);

  return (
    <form className="card form apply-form" onSubmit={onSubmit} noValidate>
      <Section n={1} title="About you" />
      <div className="field"><label htmlFor="ap-name">Full name <i>*</i></label><input id="ap-name" name="name" autoComplete="name" required minLength={2} maxLength={80} /></div>
      <div className="field"><label htmlFor="ap-email">Email <i>*</i></label><input id="ap-email" name="email" type="email" autoComplete="email" required maxLength={200} /></div>
      <div className="field"><label htmlFor="ap-phone">Phone <i>*</i></label><input id="ap-phone" name="phone" type="tel" autoComplete="tel" required minLength={6} maxLength={24} placeholder="+91" /></div>
      <div className="field"><label htmlFor="ap-loc">Current city <i>*</i></label><input id="ap-loc" name="location" autoComplete="address-level2" required minLength={2} maxLength={80} placeholder="City, country" /></div>
      <div className="field"><label htmlFor="ap-mode">Preferred work mode</label>
        <select id="ap-mode" name="workMode" defaultValue=""><option value="">No preference</option>{opt(["Hybrid", "Remote", "On-site"])}</select></div>
      <div className="field"><label htmlFor="ap-reloc">Open to relocate?</label>
        <select id="ap-reloc" name="relocate" defaultValue=""><option value="">Select</option>{opt(["Yes", "No", "Maybe, depending on role"])}</select></div>

      <Section n={2} title="Experience" />
      <div className="field"><label htmlFor="ap-title">Current job title</label><input id="ap-title" name="currentTitle" autoComplete="organization-title" maxLength={80} placeholder="e.g. Senior Software Engineer" /></div>
      <div className="field"><label htmlFor="ap-co">Current company</label><input id="ap-co" name="currentCompany" autoComplete="organization" maxLength={80} /></div>
      <div className="field"><label htmlFor="ap-exp">Total experience (years) <i>*</i></label><input id="ap-exp" name="experienceYears" type="number" inputMode="decimal" min={0} max={50} step={0.5} required /></div>
      <div className="field"><label htmlFor="ap-rel">Relevant experience (years)</label><input id="ap-rel" name="relevantYears" type="number" inputMode="decimal" min={0} max={50} step={0.5} /></div>
      <div className="field"><label htmlFor="ap-notice">Notice period <i>*</i></label>
        <select id="ap-notice" name="notice" required defaultValue=""><option value="" disabled>Select</option>{opt(["Immediate", "15 days", "30 days", "45 days", "60 days", "90 days", "Currently serving notice"])}</select></div>
      <div className="field"><label htmlFor="ap-ctc">Current CTC</label><input id="ap-ctc" name="currentCtc" maxLength={40} placeholder="e.g. 18 LPA" /></div>
      <div className="field"><label htmlFor="ap-ectc">Expected CTC</label><input id="ap-ectc" name="expectedCtc" maxLength={40} placeholder="e.g. 24 LPA" /></div>

      <Section n={3} title="Education and skills" />
      <div className="field"><label htmlFor="ap-edu">Highest qualification <i>*</i></label>
        <select id="ap-edu" name="education" required defaultValue=""><option value="" disabled>Select</option>{opt(["Diploma", "Bachelor's degree", "Master's degree", "PhD", "Other"])}</select></div>
      <div className="field"><label htmlFor="ap-inst">College or university</label><input id="ap-inst" name="institution" maxLength={120} /></div>
      <div className="field"><label htmlFor="ap-grad">Graduation year</label><input id="ap-grad" name="graduationYear" type="number" inputMode="numeric" min={1960} max={2035} /></div>
      <div className="field"><label htmlFor="ap-skills">Key skills</label><input id="ap-skills" name="skills" maxLength={300} placeholder="e.g. Python, RAG, AWS, SQL" /></div>

      <Section n={4} title="Profiles" />
      <div className="field"><label htmlFor="ap-li">LinkedIn</label><input id="ap-li" name="linkedin" maxLength={160} placeholder="linkedin.com/in/…" /></div>
      <div className="field"><label htmlFor="ap-gh">GitHub</label><input id="ap-gh" name="github" maxLength={160} placeholder="github.com/…" /></div>
      <div className="field full"><label htmlFor="ap-pf">Portfolio or website</label><input id="ap-pf" name="portfolio" maxLength={160} placeholder="https://" /></div>

      <Section n={5} title="Resume" />
      <div className="field full">
        <span className="field-label" id="ap-resume-label">Resume <i>*</i></span>
        <label htmlFor="ap-resume" className={`dropzone${dragging ? " over" : ""}${file ? " has-file" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={onDrop}>
          {file ? <FileText /> : <Upload />}
          <span>
            {file ? <><b>{file.name}</b> · {fmtSize(file.size)} · <u>Change</u></> : <><b>Choose a file</b> or drop it here</>}
            <small>PDF, DOC, DOCX or RTF, up to 4 MB</small>
          </span>
        </label>
        <input ref={fileInput} id="ap-resume" name="resume" type="file" accept={ACCEPT} aria-required="true" className="sr-only" aria-labelledby="ap-resume-label"
          onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </div>

      <Section n={6} title="Interview availability" hint="Our hiring team schedules your interviews. Tell us what suits you so we can pick a good time." />
      <div className="field full"><label htmlFor="ap-avail">When are you usually available?</label>
        <textarea id="ap-avail" name="availability" maxLength={300} rows={3} placeholder="e.g. Weekdays after 4 pm IST. Away 20 to 24 December." /></div>

      <Section n={7} title="A little more" />
      <div className="field full"><label htmlFor="ap-note">Why this role?</label>
        <textarea id="ap-note" name="note" maxLength={1200} placeholder="A project you are proud of, and why this role fits you." /></div>
      <div className="field"><label htmlFor="ap-src">How did you hear about us?</label>
        <select id="ap-src" name="source" defaultValue=""><option value="">Select</option>{opt(["LinkedIn", "Rhevix website", "Referral from a Rhevix employee", "Job board", "Social media", "Event or college", "Other"])}</select></div>
      <div className="field"><label htmlFor="ap-ref">Referred by (if any)</label><input id="ap-ref" name="referrer" maxLength={80} placeholder="Name of the employee" /></div>

      <div className="hp" aria-hidden="true"><label htmlFor="ap-website">Website</label><input id="ap-website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <label className="consent"><input type="checkbox" name="consent" required /> <span>I confirm these details are accurate, and agree that Rhevix may store my resume and details to assess this application, shared only with the people involved in hiring, as described in the <Link href="/legal/privacy">privacy statement</Link>.</span></label>
      <div className="form-foot">
        <button className="btn btn-brand btn-lg" type="submit" disabled={sending}>{sending ? "Submitting…" : "Submit application"} <ArrowRight className="arr" /></button>
        <p className={`form-status${status?.error ? " error" : ""}`} role="status" aria-live="polite">
          {status?.msg}{status?.portal && <> <Link href={status.portal}>Open the candidate portal</Link>.</>}
        </p>
      </div>
    </form>
  );
}

function Section({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="form-section">
      <span className="form-section-n">{String(n).padStart(2, "0")}</span>
      <div><h3>{title}</h3>{hint && <p>{hint}</p>}</div>
    </div>
  );
}
