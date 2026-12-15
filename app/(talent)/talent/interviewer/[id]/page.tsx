import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft, ArrowUpRight, CalendarClock, CheckCircle2, FileText, Video } from 'lucide-react'

import { submitFeedback } from '@/lib/talent/actions'
import { InterviewBadge } from '@/components/talent/status-badge'
import { SubmitButton } from '@/components/talent/submit-button'
import { Timeline } from '@/components/talent/timeline'
import { Label } from '@/components/talent/ui/label'
import type { Application } from '@/lib/talent/types'
import { Textarea } from '@/components/talent/ui/textarea'
import { getStaffSession } from '@/lib/talent/auth'
import { readStore } from '@/lib/talent/store'
import { INTERVIEW_LABEL, stageName } from '@/lib/talent/types'
import { formatDateTime } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

export default async function InterviewerCandidatePage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams])
  const session = await getStaffSession()
  if (!session) redirect('/talent/login')
  const store = await readStore()
  const app = store.applications.find((a) => a.id === params.id)
  if (!app) notFound()

  const assigned = store.interviews.some((i) => i.applicationId === app.id && i.interviewerId === session.userId)
  if (!assigned) notFound()

  const job = store.jobs.find((j) => j.id === app.jobId)!
  const interviews = store.interviews.filter((i) => i.applicationId === app.id && i.interviewerId === session.userId)
  const current = interviews.find((i) => i.stage === app.stage) ?? interviews.sort((a, b) => b.stage - a.stage)[0]
  const events = store.events.filter((e) => e.applicationId === app.id)

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/talent/interviewer" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
        <ArrowLeft size={13} aria-hidden /> My interviews
      </Link>

      <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-navy-800">{app.name}</h2>
            <p className="mt-1 text-[13px] text-muted">
              {job.title} · {job.team} · {job.location}
            </p>
            <p className="mt-1 text-[12px] text-muted">
              {app.email} · {app.phone} · {app.location || 'Location not given'}
            </p>
          </div>
          {current && (
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-[0.08em] text-muted">Stage {current.stage}</p>
              <p className="text-[13px] font-medium text-navy-800">{stageName(current.stage)}</p>
              <div className="mt-1 flex justify-end">
                <InterviewBadge status={current.status} />
              </div>
            </div>
          )}
        </div>

        <a
          href={`/api/resume/${app.id}`}
          className="mt-4 flex items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-3 text-[12.5px] text-navy-800 transition hover:border-brand/30"
        >
          <FileText size={15} className="text-brand" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{app.resumeName}</span>
          <span className="text-[11px] text-muted">Open resume</span>
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          {current && (current.status === 'awaiting_slots' || current.status === 'awaiting_candidate') && (
            <section className="rounded-card border border-line bg-white p-5 shadow-card">
              <div className="flex items-center gap-2">
                <CalendarClock size={15} className="text-brand" aria-hidden />
                <h3 className="text-[13.5px] font-semibold text-navy-800">Being scheduled by HR</h3>
              </div>
              <p className="mt-1 text-[12.5px] text-muted">
                HR will choose the time. You will get an email and a calendar invite as soon as it is booked.
              </p>
            </section>
          )}

          {current && current.status === 'scheduled' && !current.feedback && (
            <section className="rounded-card border border-line bg-white p-5 shadow-card">
              <div className="flex items-center gap-2">
                <Video size={15} className="text-brand" aria-hidden />
                <h3 className="text-[13.5px] font-semibold text-navy-800">Interview scheduled</h3>
              </div>
              <p className="mt-1 text-[13px] text-navy-800">{formatDateTime(current.scheduledFor!)}</p>
              <p className="text-[12px] text-muted">{current.durationMinutes ?? 45} minutes · video call · scheduled by HR, invite sent to both sides</p>
            </section>
          )}

          {current && current.status === 'scheduled' && (
            <section className="rounded-card border border-line bg-white p-5 shadow-card">
              <h3 className="text-[13.5px] font-semibold text-navy-800">Submit feedback</h3>
              <p className="mt-1 text-[12px] text-muted">Pass, Fail or Hold decides the next step. You can add notes for HR.</p>
              {searchParams.error === 'feedback' && (
                <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                  Choose a decision and a rating from 1 to 5.
                </p>
              )}
              <form action={submitFeedback.bind(null, current.id)} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                  <div className="space-y-1">
                    <Label htmlFor="decision" className="text-[11px] text-muted">Decision</Label>
                    <select
                      id="decision"
                      name="decision"
                      required
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                    >
                      <option value="">Choose…</option>
                      <option value="pass">Pass — move ahead</option>
                      <option value="fail">Fail — reject</option>
                      <option value="hold">Hold — ask HR</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rating" className="text-[11px] text-muted">Rating (1–5)</Label>
                    <select
                      id="rating"
                      name="rating"
                      required
                      className="h-9 w-full rounded-md border border-input bg-white px-3 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>{n}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="strengths" className="text-[11px] text-muted">Strengths</Label>
                  <Textarea id="strengths" name="strengths" rows={2} placeholder="What was strong?" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="concerns" className="text-[11px] text-muted">Concerns</Label>
                  <Textarea id="concerns" name="concerns" rows={2} placeholder="What is the risk?" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="notes" className="text-[11px] text-muted">Notes for HR</Label>
                  <Textarea id="notes" name="notes" rows={2} placeholder="Optional" />
                </div>
                <SubmitButton size="sm" className="rounded-full bg-brand hover:bg-brand-dark">Submit feedback</SubmitButton>
              </form>
            </section>
          )}

          {current?.feedback && (
            <section className="rounded-card border border-line bg-white p-5 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-semibold text-navy-800">Your feedback</h3>
                <InterviewBadge status="completed" />
              </div>
              <p className="mt-2 text-[12.5px] font-medium capitalize text-navy-800">
                {current.feedback.decision} · {current.feedback.rating}/5
              </p>
              {current.feedback.strengths && <p className="mt-1 text-[12.5px] text-muted">{current.feedback.strengths}</p>}
              {current.feedback.concerns && <p className="mt-1 text-[12.5px] text-muted">{current.feedback.concerns}</p>}
              {current.feedback.notes && <p className="mt-1 text-[12.5px] text-muted">{current.feedback.notes}</p>}
            </section>
          )}

          {current && ['completed', 'skipped', 'cancelled', 'awaiting_slots', 'awaiting_candidate'].includes(current.status) && !current.feedback && current.status !== 'awaiting_slots' && current.status !== 'awaiting_candidate' && (
            <section className="rounded-card border border-line bg-white p-5 shadow-card">
              <h3 className="text-[13.5px] font-semibold text-navy-800">{INTERVIEW_LABEL[current.status]}</h3>
              <p className="mt-1 text-[12px] text-muted">No action from you right now.</p>
            </section>
          )}

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">History with this candidate</h3>
            <div className="mt-3">
              <Timeline events={events} limit={6} />
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Job description</h3>
            <p className="mt-2 text-[12px] leading-relaxed text-muted">{job.summary}</p>
            <ul className="mt-3 space-y-1.5">
              {job.requirements.slice(0, 4).map((req) => (
                <li key={req} className="text-[11.5px] leading-relaxed text-muted">· {req}</li>
              ))}
            </ul>
            <Link href={`/careers/${job.id}`} className="mt-3 inline-flex items-center gap-1 text-[12px] font-medium text-brand hover:underline">
              Read full JD <ArrowUpRight size={12} aria-hidden />
            </Link>
          </section>

          <CandidateFacts app={app} />

          <section className="rounded-card border border-line bg-surface p-4">
            <p className="text-[11.5px] font-semibold text-navy-800">Candidate note</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{app.note || 'No note was added with the application.'}</p>
          </section>

          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h3 className="text-[13.5px] font-semibold text-navy-800">All stages</h3>
            <ul className="mt-2 space-y-2">
              {interviews
                .sort((a, b) => a.stage - b.stage)
                .map((interview) => (
                  <li key={interview.id} className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-muted">Stage {interview.stage}</span>
                    <InterviewBadge status={interview.status} />
                  </li>
                ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

function CandidateFacts({ app }: { app: Application }) {
  const p = app.profile ?? {}
  const rows: [string, string | undefined][] = [
    ['Current role', [p.currentTitle, p.currentCompany].filter(Boolean).join(' at ') || undefined],
    ['Experience', p.experienceYears ? `${p.experienceYears} years${p.relevantYears ? ` (${p.relevantYears} relevant)` : ''}` : undefined],
    ['Education', [p.education, p.institution, p.graduationYear].filter(Boolean).join(', ') || undefined],
    ['Key skills', p.skills],
    ['Notice period', app.notice || undefined],
    ['LinkedIn', app.linkedin || undefined],
    ['GitHub', p.github],
    ['Portfolio', p.portfolio],
  ]
  const shown = rows.filter(([, v]) => v)
  if (!shown.length) return null
  return (
    <section className="rounded-card border border-line bg-white p-5 shadow-card">
      <h3 className="text-[13.5px] font-semibold text-navy-800">Candidate profile</h3>
      <dl className="mt-3 space-y-2 text-[12px]">
        {shown.map(([k, v]) => (
          <div key={k}>
            <dt className="text-muted">{k}</dt>
            <dd className="break-words text-navy-800">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
