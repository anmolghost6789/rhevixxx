import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  FileText,
  Mail,
  MapPin,
  PauseCircle,
  RotateCcw,
  SkipForward,
  Sparkles,
  Undo2,
  XCircle,
} from 'lucide-react'

import { hrScheduleInterview, hrScreenApplication, hrUpdateApplication } from '@/lib/talent/actions'
import { ScreeningBadge } from '@/components/talent/screening-badge'
import { InterviewBadge, StatusBadge } from '@/components/talent/status-badge'
import { StageTrack } from '@/components/talent/stage-track'
import { SubmitButton } from '@/components/talent/submit-button'
import { Timeline } from '@/components/talent/timeline'
import { Label } from '@/components/talent/ui/label'
import { Textarea } from '@/components/talent/ui/textarea'
import { screeningConfigured } from '@/lib/talent/screening'
import { readStore } from '@/lib/talent/store'
import { INTERVIEW_LABEL, stageName, type Application } from '@/lib/talent/types'
import { formatDateTime, fromNow, nowMs, reference, toLocalInput } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

const SCHEDULE_NOTICE: Record<string, { ok: boolean; text: string }> = {
  done: { ok: true, text: 'Interview scheduled. The candidate and the interviewer have both been emailed the invite.' },
  time: { ok: false, text: 'Choose a date and time at least a few minutes from now, and a length of 30 to 90 minutes.' },
  interviewer: { ok: false, text: 'Choose an interviewer.' },
  conflict: { ok: false, text: 'That interviewer already has an interview at that time. Choose another time or interviewer.' },
  busy: { ok: false, text: "That time is busy in the interviewer's Google Calendar. Choose another time, or tick “Book anyway”." },
  status: { ok: false, text: 'Reactivate the application before scheduling an interview.' },
}

const PROFILE_FIELDS: [keyof NonNullable<Application['profile']>, string][] = [
  ['currentTitle', 'Current title'],
  ['currentCompany', 'Current company'],
  ['experienceYears', 'Total experience (years)'],
  ['relevantYears', 'Relevant experience (years)'],
  ['currentCtc', 'Current CTC'],
  ['expectedCtc', 'Expected CTC'],
  ['workMode', 'Preferred work mode'],
  ['relocate', 'Open to relocate'],
  ['education', 'Highest qualification'],
  ['institution', 'Institution'],
  ['graduationYear', 'Graduation year'],
  ['skills', 'Key skills'],
  ['github', 'GitHub'],
  ['portfolio', 'Portfolio'],
  ['source', 'Heard about us'],
  ['referrer', 'Referred by'],
]

export default async function HrApplicationPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ schedule?: string }> }) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams])
  const store = await readStore()
  const app = store.applications.find((a) => a.id === params.id)
  if (!app) notFound()
  const job = store.jobs.find((j) => j.id === app.jobId)!
  const interviews = store.interviews.filter((i) => i.applicationId === app.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const current = interviews.find((i) => i.stage === app.stage && i.status !== 'cancelled' && i.status !== 'skipped') ?? interviews.find((i) => i.stage === app.stage)
  const interviewer = store.users.find((u) => u.id === current?.interviewerId)
  const interviewers = store.users.filter((u) => u.role === 'interviewer')
  const events = store.events.filter((e) => e.applicationId === app.id)
  const emails = store.emails.filter((e) => e.applicationId === app.id)
  const action = hrUpdateApplication.bind(null, app.id)
  const screenAction = hrScreenApplication.bind(null, app.id)
  const scheduleAction = hrScheduleInterview.bind(null, app.id)
  const scheduleNotice = searchParams.schedule ? SCHEDULE_NOTICE[searchParams.schedule] : null
  const canSchedule = app.status === 'active' && (!current || ['awaiting_slots', 'awaiting_candidate', 'scheduled'].includes(current.status))
  const suggestedInterviewer = current?.interviewerId || job.stageInterviewers[String(app.stage)] || ''
  const profile = app.profile ?? {}
  const screening = app.screening
  const screeningReady = screeningConfigured()

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Link href="/talent/hr/applications" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
        <ArrowLeft size={13} aria-hidden /> Applicants
      </Link>

      <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-navy-800">{app.name}</h2>
              <StatusBadge status={app.status} />
            </div>
            <p className="mt-1 text-[13px] text-muted">
              {job.title} · {job.team} · Reference {reference(app.id)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
              <span className="inline-flex items-center gap-1"><Mail size={12} aria-hidden /> {app.email}</span>
              <span>{app.phone}</span>
              <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden /> {app.location || 'Not given'}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {app.status === 'active' ? (
              <>
                <form action={action}>
                  <input type="hidden" name="intent" value="advance" />
                  <SubmitButton size="sm" className="rounded-full bg-brand hover:bg-brand-dark">
                    {app.stage >= 4 ? 'Select candidate' : 'Move forward'}
                  </SubmitButton>
                </form>
                {app.stage > 1 && (
                  <form action={action}>
                    <input type="hidden" name="intent" value="back" />
                    <SubmitButton size="sm" variant="outline" className="rounded-full">
                      <Undo2 size={13} aria-hidden /> Move back
                    </SubmitButton>
                  </form>
                )}
                {app.stage < 4 && (
                  <form action={action}>
                    <input type="hidden" name="intent" value="skip" />
                    <SubmitButton size="sm" variant="outline" className="rounded-full">
                      <SkipForward size={13} aria-hidden /> Skip stage
                    </SubmitButton>
                  </form>
                )}
                <form action={action}>
                  <input type="hidden" name="intent" value="hold" />
                  <SubmitButton size="sm" variant="ghost" className="rounded-full text-amber-700">
                    <PauseCircle size={13} aria-hidden /> Hold
                  </SubmitButton>
                </form>
              </>
            ) : (
              <form action={action}>
                <input type="hidden" name="intent" value="restore" />
                <SubmitButton size="sm" variant="outline" className="rounded-full">
                  <RotateCcw size={13} aria-hidden /> Reactivate
                </SubmitButton>
              </form>
            )}
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-1 rounded-full border border-red-200 px-3 py-2 text-[12.5px] font-medium text-red-700 hover:bg-red-50">
                <XCircle size={13} aria-hidden /> Reject
              </summary>
              <form action={action} className="absolute right-0 z-20 mt-2 w-72 space-y-2 rounded-lg border border-line bg-white p-3 shadow-lift">
                <input type="hidden" name="intent" value="reject" />
                <Label htmlFor="reason" className="text-[11px] text-muted">Reason (sent to the candidate)</Label>
                <Textarea id="reason" name="reason" rows={2} placeholder="Optional message" />
                <SubmitButton size="sm" variant="destructive" className="w-full rounded-md">Confirm rejection</SubmitButton>
              </form>
            </details>
          </div>
        </div>

        <div className="mt-5 max-w-xl">
          <StageTrack stage={app.stage} status={app.status} />
        </div>
        <p className="mt-3 text-[12px] text-muted">
          Stage {app.stage} · {stageName(app.stage)} — {current ? INTERVIEW_LABEL[current.status] : 'No interview record yet'}
          {interviewer ? ` · ${interviewer.name}` : ''}
        </p>
      </div>

      {scheduleNotice && (
        <p role="status" className={scheduleNotice.ok
          ? 'flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800'
          : 'rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-800'}>
          {scheduleNotice.ok && <CheckCircle2 size={15} aria-hidden />} {scheduleNotice.text}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-brand" aria-hidden />
                <h3 className="text-[13.5px] font-semibold text-navy-800">CV screening</h3>
              </div>
              <ScreeningBadge screening={screening} />
            </div>

            {screening?.status === 'scored' && screening.score !== null && (
              <p className="mt-2.5 text-[24px] font-semibold tracking-[-0.02em] text-navy-800">
                {screening.score}
                <span className="text-[13px] font-normal text-muted"> / 100</span>
              </p>
            )}

            <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
              {screening?.reason ?? 'Not run yet. The score appears here after an application arrives, or when you run it now.'}
            </p>

            {screening?.status === 'scored' && (
              <p className="mt-2 text-[11px] text-muted">
                {screening.model} · {fromNow(screening.at)}
                {screening.by ? ` · run by ${screening.by}` : ' · automatic'}
              </p>
            )}

            <form action={screenAction} className="mt-3">
              <SubmitButton size="sm" variant="outline" className="rounded-full">
                {screening ? 'Run again' : 'Run CV screening'}
              </SubmitButton>
            </form>
            {screening?.status !== 'not_configured' && (
              <p className="mt-2 text-[11px] leading-relaxed text-muted">
                {screeningReady
                  ? 'The score is advice only. HR makes the decision.'
                  : 'Set CV_SCREENING_API_KEY to score each new application against the job.'}
              </p>
            )}
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Interview records</h3>
            <div className="mt-3 space-y-3">
              {interviews.map((interview) => {
                const person = store.users.find((u) => u.id === interview.interviewerId)
                return (
                  <div key={interview.id} className="rounded-lg border border-line p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[12.5px] font-medium text-navy-800">
                        Stage {interview.stage} · {stageName(interview.stage)}
                      </p>
                      <InterviewBadge status={interview.status} />
                    </div>
                    <p className="mt-1 text-[11.5px] text-muted">
                      {person?.name} · {INTERVIEW_LABEL[interview.status]}
                      {interview.scheduledFor ? ` · ${formatDateTime(interview.scheduledFor)} · ${interview.durationMinutes ?? 45} min` : ''}
                    </p>
                    {interview.feedback && (
                      <div className="mt-2.5 rounded-md bg-surface p-3">
                        <p className="text-[11.5px] font-semibold text-navy-800">
                          {interview.feedback.decision === 'pass' ? 'Pass' : interview.feedback.decision === 'fail' ? 'Fail' : 'Hold'} ·{' '}
                          {interview.feedback.rating}/5
                        </p>
                        {interview.feedback.strengths && (
                          <p className="mt-1 text-[12px] text-muted">
                            <span className="font-medium text-navy-800">Strengths: </span>
                            {interview.feedback.strengths}
                          </p>
                        )}
                        {interview.feedback.concerns && (
                          <p className="mt-0.5 text-[12px] text-muted">
                            <span className="font-medium text-navy-800">Concerns: </span>
                            {interview.feedback.concerns}
                          </p>
                        )}
                        {interview.feedback.notes && <p className="mt-0.5 text-[12px] text-muted">{interview.feedback.notes}</p>}
                      </div>
                    )}
                  </div>
                )
              })}
              {interviews.length === 0 && <p className="text-[12.5px] text-muted">No interview records.</p>}
            </div>
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Activity history</h3>
            <p className="mt-1 text-[11.5px] text-muted">Every automated and manual action, in order.</p>
            <div className="mt-4">
              <Timeline events={events} />
            </div>
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <Mail size={15} className="text-brand" aria-hidden />
              <h3 className="text-[13.5px] font-semibold text-navy-800">Emails ({emails.length})</h3>
            </div>
            <div className="mt-2 divide-y divide-line">
              {emails.map((email) => (
                <details key={email.id} className="group py-2.5">
                  <summary className="cursor-pointer list-none">
                    <p className="text-[12.5px] text-navy-800">{email.subject}</p>
                    <p className="text-[11px] text-muted">
                      To {email.to} · {fromNow(email.at)} ·{' '}
                      <span className={email.sent ? 'text-emerald-700' : 'text-amber-700'}>{email.sent ? 'Sent' : 'Outbox'}</span>
                    </p>
                  </summary>
                  <p className="mt-2 whitespace-pre-line rounded-md bg-surface p-3 text-[11.5px] leading-relaxed text-muted">{email.body}</p>
                </details>
              ))}
              {emails.length === 0 && <p className="text-[12.5px] text-muted">No emails for this application.</p>}
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
              With RESEND_API_KEY set, messages send through Resend. Without it they wait here in the outbox.
            </p>
          </section>
        </div>

        <aside className="space-y-5">
          <section id="schedule" className="rounded-card border border-brand/25 bg-white p-5 shadow-card">
            <div className="flex items-center gap-2">
              <CalendarClock size={15} className="text-brand" aria-hidden />
              <h3 className="text-[13.5px] font-semibold text-navy-800">
                {current?.status === 'scheduled' ? 'Reschedule interview' : 'Schedule interview'}
              </h3>
            </div>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
              Stage {app.stage} · {stageName(app.stage)}. The candidate and the interviewer both get the invite.
            </p>
            {current?.status === 'scheduled' && current.scheduledFor && (
              <p className="mt-3 rounded-md bg-surface px-3 py-2 text-[12px] text-navy-800">
                Booked: {formatDateTime(current.scheduledFor)} · {current.durationMinutes ?? 45} min · {interviewer?.name}
              </p>
            )}
            {canSchedule ? (
              <form action={scheduleAction} className="mt-3 space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="interviewerId" className="text-[11.5px] text-muted">Interviewer</Label>
                  <select id="interviewerId" name="interviewerId" required defaultValue={suggestedInterviewer}
                    className="h-9 w-full rounded-md border border-input bg-white px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
                    <option value="" disabled>Choose…</option>
                    {interviewers.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.title}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="start" className="text-[11.5px] text-muted">Date and time (IST)</Label>
                    <input id="start" name="start" type="datetime-local" required
                      defaultValue={current?.status === 'scheduled' && current.scheduledFor ? toLocalInput(current.scheduledFor) : ''}
                      min={toLocalInput(new Date(nowMs()).toISOString())}
                      className="h-9 w-full rounded-md border border-input bg-white px-2 text-[12.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="minutes" className="text-[11.5px] text-muted">Length</Label>
                    <select id="minutes" name="minutes" defaultValue={String(current?.durationMinutes ?? 45)}
                      className="h-9 w-full rounded-md border border-input bg-white px-2 text-[12.5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30">
                      {[30, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
                    </select>
                  </div>
                </div>
                {searchParams.schedule === 'busy' && (
                  <label className="flex items-center gap-2 text-[12px] text-muted">
                    <input type="checkbox" name="ignoreBusy" className="accent-[#0060F0]" /> Book anyway
                  </label>
                )}
                <SubmitButton size="sm" pendingLabel="Scheduling…" className="w-full rounded-md bg-brand hover:bg-brand-dark">
                  {current?.status === 'scheduled' ? 'Reschedule and notify both' : 'Schedule and notify both'}
                </SubmitButton>
              </form>
            ) : (
              <p className="mt-3 text-[12px] text-muted">
                {app.status !== 'active' ? 'Reactivate the application to schedule.' : 'This stage is done. Move the candidate forward to schedule the next one.'}
              </p>
            )}
            <div className="mt-3 border-t border-line pt-3 text-[11.5px] leading-relaxed text-muted">
              Default interviewers for this role:{' '}
              {[1, 2, 3, 4]
                .map((n) => `${n}: ${store.users.find((u) => u.id === job.stageInterviewers[String(n)])?.name ?? 'not set'}`)
                .join(' · ')}
            </div>
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Candidate</h3>
            <a
              href={`/api/resume/${app.id}`}
              className="mt-3 flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2.5 text-[12px] text-navy-800 transition hover:border-brand/30"
            >
              <FileText size={14} className="text-brand" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{app.resumeName}</span>
              <span className="text-[11px] text-muted">Open</span>
            </a>
            <dl className="mt-3 space-y-2 text-[12px]">
              <div className="flex justify-between gap-3"><dt className="text-muted">Notice period</dt><dd className="text-right text-navy-800">{app.notice || 'Not given'}</dd></div>
              {PROFILE_FIELDS.filter(([key]) => profile[key]).map(([key, label]) => (
                <div key={key} className="flex justify-between gap-3"><dt className="shrink-0 text-muted">{label}</dt><dd className="min-w-0 break-words text-right text-navy-800">{profile[key]}</dd></div>
              ))}
              <div className="flex justify-between gap-3"><dt className="text-muted">LinkedIn</dt><dd className="min-w-0 truncate text-right text-navy-800">{app.linkedin || 'Not given'}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Applied</dt><dd className="text-navy-800">{fromNow(app.createdAt)}</dd></div>
            </dl>
            {profile.availability && (
              <div className="mt-3 rounded-md border border-brand/20 bg-brand-soft/40 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-brand-dark">Interview availability</p>
                <p className="mt-1 text-[12px] leading-relaxed text-navy-800">{profile.availability}</p>
              </div>
            )}
            {app.note && <p className="mt-3 rounded-md bg-surface p-3 text-[12px] leading-relaxed text-muted">{app.note}</p>}
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Add a note</h3>
            <form action={action} className="mt-3 space-y-2">
              <input type="hidden" name="intent" value="note" />
              <Textarea name="note" rows={3} placeholder="Context for the next reviewer" required />
              <SubmitButton size="sm" className="w-full rounded-md bg-navy-800 hover:bg-navy-700">Save note</SubmitButton>
            </form>
          </section>

          <section className="rounded-card border border-line bg-surface p-4">
            <p className="flex items-center gap-1.5 text-[11.5px] font-semibold text-navy-800">
              <CheckCircle2 size={13} className="text-emerald-600" aria-hidden /> Automated rules
            </p>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
              <li>Pass moves the candidate ahead. Stage 4 Pass selects.</li>
              <li>Fail rejects. Hold returns the file to HR.</li>
              <li>HR schedules every interview. Both sides get the invite.</li>
            </ul>
            <p className="mt-2 text-[11px] text-muted">
              <Link href={`/talent/interviewer/${app.id}`} className="inline-flex items-center gap-1 text-brand hover:underline">
                Open interviewer view <ArrowUpRight size={11} aria-hidden />
              </Link>
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
