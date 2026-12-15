import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

import { ScreeningBadge } from '@/components/talent/screening-badge'
import { StatusBadge } from '@/components/talent/status-badge'
import { readStore } from '@/lib/talent/store'
import { STAGES } from '@/lib/talent/types'
import { formatDate } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

export default async function ApplicationsPage(props: { searchParams: Promise<{ stage?: string }> }) {
  const searchParams = await props.searchParams
  const store = await readStore()
  const stageFilter = Number(searchParams.stage)
  const list = store.applications.filter((a) => (stageFilter ? a.stage === stageFilter : true))

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Applicants</h2>
        <p className="mt-1 text-[13px] text-muted">Every application, its stage, and who owns the next move.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/talent/hr/applications"
          className={`rounded-full border px-3 py-1.5 text-[12px] transition ${!stageFilter ? 'border-brand/30 bg-brand-soft text-brand-dark' : 'border-line bg-white text-muted hover:text-navy-800'}`}
        >
          All ({store.applications.length})
        </Link>
        {STAGES.map((stage) => (
          <Link
            key={stage.n}
            href={`/talent/hr/applications?stage=${stage.n}`}
            className={`rounded-full border px-3 py-1.5 text-[12px] transition ${
              stageFilter === stage.n ? 'border-brand/30 bg-brand-soft text-brand-dark' : 'border-line bg-white text-muted hover:text-navy-800'
            }`}
          >
            {stage.short} ({store.applications.filter((a) => a.stage === stage.n).length})
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-card border border-line bg-white shadow-card">
        <table className="w-full min-w-[820px] text-left">
          <thead className="border-b border-line bg-surface/70 text-[11px] uppercase tracking-[0.06em] text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Candidate</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Stage</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">CV score</th>
              <th className="hidden px-4 py-3 font-medium lg:table-cell">Interviewer</th>
              <th className="hidden px-4 py-3 font-medium lg:table-cell">Applied</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((app) => {
              const job = store.jobs.find((j) => j.id === app.jobId)
              const interview = store.interviews.find((i) => i.applicationId === app.id && i.stage === app.stage)
              const interviewer = store.users.find((u) => u.id === interview?.interviewerId)
              return (
                <tr key={app.id} className="text-[13px] transition hover:bg-surface/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-navy-800">{app.name}</p>
                    <p className="text-[11.5px] text-muted">{app.email}</p>
                  </td>
                  <td className="px-4 py-3 text-muted">{job?.title}</td>
                  <td className="px-4 py-3 text-muted">
                    {app.stage} · {STAGES[app.stage - 1].short}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={app.status} />
                  </td>
                  <td className="px-4 py-3">
                    <ScreeningBadge screening={app.screening} />
                  </td>
                  <td className="hidden px-4 py-3 text-muted lg:table-cell">{interviewer?.name ?? '—'}</td>
                  <td className="hidden px-4 py-3 text-muted lg:table-cell">{formatDate(app.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/talent/hr/applications/${app.id}`} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand hover:underline">
                      Open <ArrowRight size={13} aria-hidden />
                    </Link>
                  </td>
                </tr>
              )
            })}
            {list.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[13px] text-muted">
                  No applications in this stage.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
