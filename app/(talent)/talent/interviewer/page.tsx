import Link from 'next/link'
import { ArrowRight, CalendarCheck, CheckCircle2, Clock } from 'lucide-react'

import { InterviewBadge } from '@/components/talent/status-badge'
import { getStaffSession } from '@/lib/talent/auth'
import { readStore } from '@/lib/talent/store'
import { stageName } from '@/lib/talent/types'
import { formatDateTime, fromNow, nowMs } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

export default async function InterviewerDashboard(props: { searchParams: Promise<{ feedback?: string }> }) {
  const searchParams = await props.searchParams
  const session = await getStaffSession()
  const store = await readStore()
  if (!session) return null

  const mine = store.interviews
    .filter((i) => i.interviewerId === session.userId)
    .map((interview) => ({
      interview,
      app: store.applications.find((a) => a.id === interview.applicationId)!,
    }))
    .filter((row) => row.app)

  const toBeScheduled = mine.filter((r) => r.interview.status === 'awaiting_slots' || r.interview.status === 'awaiting_candidate')
  const scheduled = mine
    .filter((r) => r.interview.status === 'scheduled')
    .sort((a, b) => (a.interview.scheduledFor ?? '').localeCompare(b.interview.scheduledFor ?? ''))
  const feedbackDue = scheduled.filter((r) => r.interview.scheduledFor && new Date(r.interview.scheduledFor).getTime() < nowMs())

  const jobOf = (jobId: string) => store.jobs.find((j) => j.id === jobId)

  return (
    <div className="space-y-7">
      <div>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-brand">Interview console</p>
        <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Your interviews</h2>
        <p className="mt-1 text-[13px] text-muted">
          {feedbackDue.length > 0
            ? `${feedbackDue.length} interview${feedbackDue.length === 1 ? '' : 's'} need your feedback.`
            : 'HR schedules your interviews. You get an email and a calendar invite for each one.'}
        </p>
      </div>

      {searchParams.feedback && (
        <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
          <CheckCircle2 size={15} aria-hidden /> Feedback saved. The pipeline applied the next step automatically.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Scheduled', value: scheduled.length - feedbackDue.length, icon: CalendarCheck },
          { label: 'Being scheduled by HR', value: toBeScheduled.length, icon: Clock },
          { label: 'Completed', value: mine.filter((r) => r.interview.status === 'completed').length, icon: CheckCircle2 },
          { label: 'Feedback due', value: feedbackDue.length, icon: CheckCircle2 },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-card border border-line bg-white p-4 shadow-card">
            <div className="flex items-center justify-between">
              <p className="text-[11.5px] text-muted">{label}</p>
              <Icon size={14} className="text-brand" aria-hidden />
            </div>
            <p className="mt-1.5 text-[24px] font-semibold tabular-nums text-navy-800">{value}</p>
          </div>
        ))}
      </div>

      {feedbackDue.length > 0 && (
        <section className="rounded-card border border-amber-200 bg-amber-50/40 p-5">
          <h3 className="text-[13.5px] font-semibold text-navy-800">Action needed: submit feedback</h3>
          <p className="mt-1 text-[12px] text-muted">The candidate cannot move to the next stage until you do.</p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {feedbackDue.map(({ interview, app }) => (
              <Link
                key={interview.id}
                href={`/talent/interviewer/${app.id}`}
                className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white px-4 py-3 transition hover:border-amber-400"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-navy-800">{app.name}</p>
                  <p className="truncate text-[11.5px] text-muted">
                    {jobOf(app.jobId)?.title} · Stage {interview.stage} · {stageName(interview.stage)}
                  </p>
                </div>
                <ArrowRight size={15} className="shrink-0 text-amber-600" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h3 className="text-[13.5px] font-semibold text-navy-800">Upcoming</h3>
          <div className="mt-3 divide-y divide-line">
            {scheduled.map(({ interview, app }) => (
              <Link key={interview.id} href={`/talent/interviewer/${app.id}`} className="block py-3 transition hover:bg-surface/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-navy-800">{app.name}</p>
                  <InterviewBadge status={interview.status} />
                </div>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {jobOf(app.jobId)?.title} · {formatDateTime(interview.scheduledFor!)}
                </p>
              </Link>
            ))}
            {scheduled.length === 0 && <p className="py-3 text-[12.5px] text-muted">Nothing scheduled yet.</p>}
          </div>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h3 className="text-[13.5px] font-semibold text-navy-800">Being scheduled by HR</h3>
          <div className="mt-3 divide-y divide-line">
            {toBeScheduled.map(({ interview, app }) => (
              <Link key={interview.id} href={`/talent/interviewer/${app.id}`} className="block py-3 transition hover:bg-surface/50">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-navy-800">{app.name}</p>
                  <InterviewBadge status={interview.status} />
                </div>
                <p className="mt-0.5 text-[11.5px] text-muted">
                  {jobOf(app.jobId)?.title} · Stage {interview.stage} · {stageName(interview.stage)}
                </p>
              </Link>
            ))}
            {toBeScheduled.length === 0 && <p className="py-3 text-[12.5px] text-muted">Nothing waiting.</p>}
          </div>
        </section>
      </div>

      <section className="rounded-card border border-line bg-white p-5 shadow-card">
        <h3 className="text-[13.5px] font-semibold text-navy-800">Recent feedback you gave</h3>
        <div className="mt-3 divide-y divide-line">
          {mine
            .filter((r) => r.interview.feedback)
            .slice(0, 5)
            .map(({ interview, app }) => (
              <div key={interview.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-[12.5px] font-medium text-navy-800">{app.name}</p>
                  <p className="text-[11.5px] text-muted">
                    Stage {interview.stage} · {fromNow(interview.feedback!.submittedAt)}
                  </p>
                </div>
                <span className="text-[11.5px] font-medium capitalize text-muted">
                  {interview.feedback!.decision} · {interview.feedback!.rating}/5
                </span>
              </div>
            ))}
          {mine.filter((r) => r.interview.feedback).length === 0 && (
            <p className="py-3 text-[12.5px] text-muted">No feedback submitted yet.</p>
          )}
        </div>
      </section>
    </div>
  )
}
