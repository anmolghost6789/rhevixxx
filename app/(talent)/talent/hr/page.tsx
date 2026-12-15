import Link from 'next/link'
import { AlertTriangle, ArrowRight, CalendarCheck, CheckCircle2, Mail, Sparkles } from 'lucide-react'

import { InterviewBadge, StatusBadge } from '@/components/talent/status-badge'
import { StageTrack } from '@/components/talent/stage-track'
import { readStore } from '@/lib/talent/store'
import { STAGES, type StageNumber } from '@/lib/talent/types'
import { formatDate, formatDateTime, fromNow, nowMs } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

export default async function HrOverview() {
  const store = await readStore()
  const activeApps = store.applications.filter((a) => a.status === 'active')
  const holds = store.applications.filter((a) => a.status === 'hold')
  const interviews = store.interviews
  const week = nowMs() + 7 * 86400000
  const upcoming = interviews
    .filter((i) => i.status === 'scheduled' && i.scheduledFor && new Date(i.scheduledFor).getTime() < week)
    .sort((a, b) => (a.scheduledFor ?? '').localeCompare(b.scheduledFor ?? ''))

  // Stages waiting for HR to choose an interviewer and a time.
  const toSchedule = activeApps.filter((app) => {
    const current = interviews.find((i) => i.applicationId === app.id && i.stage === app.stage && i.status !== 'cancelled' && i.status !== 'skipped')
    return !current || current.status === 'awaiting_slots' || current.status === 'awaiting_candidate'
  })
  const sentEmails = store.emails.length
  const automated = store.events.filter((e) => e.actor === 'System').length

  const attention = [
    ...toSchedule.map((app) => ({ app, reason: `Schedule Stage ${app.stage}: choose interviewer and time`, href: `/talent/hr/applications/${app.id}#schedule` })),
    ...holds.map((app) => ({ app, reason: 'On hold after an interviewer decision', href: `/talent/hr/applications/${app.id}` })),
  ].slice(0, 8)

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-brand">Talent operations</p>
          <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Today at a glance</h2>
          <p className="mt-1 text-[13px] text-muted">The system ran {automated} actions. You only see what needs a decision.</p>
        </div>
        <Link
          href="/talent/hr/jobs/new"
          className="inline-flex items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-brand-dark"
        >
          Create a role <ArrowRight size={14} aria-hidden />
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Live roles', value: store.jobs.filter((j) => j.status === 'published').length, hint: 'Published on careers' },
          { label: 'Active applications', value: activeApps.length, hint: `${store.applications.length} all time` },
          { label: 'Interviews this week', value: upcoming.length, hint: `${toSchedule.length} to schedule` },
          { label: 'Needs your attention', value: attention.length, hint: `${holds.length} on hold` },
        ].map((tile) => (
          <div key={tile.label} className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="text-[11.5px] text-muted">{tile.label}</p>
            <p className="mt-1.5 text-[26px] font-semibold tabular-nums tracking-[-0.03em] text-navy-800">{tile.value}</p>
            <p className="mt-0.5 text-[11px] text-muted">{tile.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-[13.5px] font-semibold text-navy-800">Pipeline</h3>
            <Link href="/talent/hr/applications" className="text-[12px] font-medium text-brand hover:underline">
              All applicants
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {STAGES.map((stage) => {
              const apps = activeApps.filter((a) => a.stage === (stage.n as StageNumber))
              return (
                <div key={stage.n} className="rounded-lg border border-line bg-surface/60 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11.5px] font-medium text-navy-800">
                      {stage.n}. {stage.short}
                    </p>
                    <span className="rounded-full bg-white px-1.5 text-[11px] font-semibold tabular-nums text-muted ring-1 ring-line">
                      {apps.length}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {apps.slice(0, 3).map((app) => {
                      const job = store.jobs.find((j) => j.id === app.jobId)
                      return (
                        <li key={app.id}>
                          <Link
                            href={`/talent/hr/applications/${app.id}`}
                            className="block truncate rounded-md px-1.5 py-1 text-[12px] text-navy-800 transition hover:bg-white"
                          >
                            {app.name}
                            <span className="text-muted"> · {job?.title}</span>
                          </Link>
                        </li>
                      )
                    })}
                    {apps.length === 0 && <li className="px-1.5 py-1 text-[11.5px] text-muted">Nobody here yet.</li>}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="text-amber-600" aria-hidden />
            <h3 className="text-[13.5px] font-semibold text-navy-800">Needs your attention</h3>
          </div>
          <ul className="mt-3 space-y-2">
            {attention.map(({ app, reason, href }) => (
              <li key={`${app.id}-${reason}`}>
                <Link
                  href={href}
                  className="block rounded-lg border border-line px-3 py-2.5 transition hover:border-amber-300 hover:bg-amber-50/40"
                >
                  <p className="text-[12.5px] font-medium text-navy-800">{app.name}</p>
                  <p className="text-[11.5px] text-muted">{reason}</p>
                </Link>
              </li>
            ))}
            {attention.length === 0 && (
              <li className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-3 text-[12px] text-emerald-800">
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" aria-hidden /> Nothing needs you right now.
              </li>
            )}
          </ul>
          <div className="mt-4 border-t border-line pt-3">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
              <Sparkles size={12} aria-hidden /> Automation today
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              {store.events.filter((e) => e.actor === 'System').length} system actions · {sentEmails} emails queued ·{' '}
              {toSchedule.length} to schedule
            </p>
          </div>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center gap-2">
            <CalendarCheck size={15} className="text-brand" aria-hidden />
            <h3 className="text-[13.5px] font-semibold text-navy-800">Upcoming interviews</h3>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {upcoming.slice(0, 4).map((interview) => {
              const app = store.applications.find((a) => a.id === interview.applicationId)!
              const job = store.jobs.find((j) => j.id === app.jobId)
              const interviewer = store.users.find((u) => u.id === interview.interviewerId)
              return (
                <li key={interview.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <Link href={`/talent/hr/applications/${app.id}`} className="truncate text-[12.5px] font-medium text-navy-800 hover:text-brand">
                      {app.name} · {stageLabel(interview.stage)}
                    </Link>
                    <p className="text-[11.5px] text-muted">
                      {formatDateTime(interview.scheduledFor!)} · {interviewer?.name}
                    </p>
                  </div>
                  <InterviewBadge status={interview.status} />
                </li>
              )
            })}
            {upcoming.length === 0 && <li className="py-3 text-[12px] text-muted">No confirmed interviews yet.</li>}
          </ul>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex items-center gap-2">
            <Mail size={15} className="text-brand" aria-hidden />
            <h3 className="text-[13.5px] font-semibold text-navy-800">Recent activity</h3>
          </div>
          <ul className="mt-3 space-y-2.5">
            {store.events.slice(0, 5).map((event) => {
              const app = store.applications.find((a) => a.id === event.applicationId)
              return (
                <li key={event.id}>
                  <Link href={app ? `/talent/hr/applications/${app.id}` : '/talent/hr'} className="flex items-start gap-2 text-[12px] text-muted hover:text-navy-800">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                    <span>
                      {event.message}
                      <span className="block text-[11px] text-muted/70">
                        {event.actor} · {fromNow(event.at)}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className="rounded-card border border-line bg-white p-5 shadow-card">
        <h3 className="text-[13.5px] font-semibold text-navy-800">Stage progress</h3>
        <div className="mt-4 space-y-3">
          {activeApps.slice(0, 5).map((app) => (
            <div key={app.id} className="flex flex-wrap items-center gap-3">
              <Link href={`/talent/hr/applications/${app.id}`} className="w-36 shrink-0 truncate text-[12.5px] font-medium text-navy-800 hover:text-brand">
                {app.name}
              </Link>
              <div className="min-w-[220px] flex-1">
                <StageTrack stage={app.stage} status={app.status} compact />
              </div>
              <StatusBadge status={app.status} />
              <span className="hidden text-[11px] text-muted sm:inline">{formatDate(app.createdAt)}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function stageLabel(stage: number) {
  return STAGES[stage - 1]?.short ?? `Stage ${stage}`
}
