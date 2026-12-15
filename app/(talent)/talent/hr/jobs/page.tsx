import Link from 'next/link'
import { ArrowRight, Plus } from 'lucide-react'

import { Badge } from '@/components/talent/ui/badge'
import { Button } from '@/components/talent/ui/button'
import { readStore } from '@/lib/talent/store'
import { formatDate } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

const STATUS_STYLES: Record<string, string> = {
  published: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  draft: 'border-line bg-surface text-muted',
  closed: 'border-slate-200 bg-slate-50 text-slate-600',
}

export default async function HrJobsPage() {
  const store = await readStore()

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Job roles</h2>
          <p className="mt-1 text-[13px] text-muted">Create a role, publish it, and the careers page updates at once.</p>
        </div>
        <Link href="/talent/hr/jobs/new">
          <Button className="rounded-full bg-brand hover:bg-brand-dark">
            <Plus size={15} aria-hidden /> New role
          </Button>
        </Link>
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-white shadow-card">
        <table className="w-full text-left">
          <thead className="border-b border-line bg-surface/70 text-[11px] uppercase tracking-[0.06em] text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="hidden px-4 py-3 font-medium md:table-cell">Visibility</th>
              <th className="hidden px-4 py-3 font-medium sm:table-cell">Applicants</th>
              <th className="hidden px-4 py-3 font-medium lg:table-cell">Created</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {store.jobs.map((job) => {
              const count = store.applications.filter((a) => a.jobId === job.id).length
              return (
                <tr key={job.id} className="text-[13px] transition hover:bg-surface/50">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-navy-800">{job.title}</p>
                    <p className="text-[11.5px] text-muted">
                      {job.team} · {job.location} · {job.mode}
                    </p>
                  </td>
                  <td className="hidden px-4 py-3.5 md:table-cell">
                    <Badge variant="outline" className={`rounded-full border px-2.5 text-[11px] font-medium capitalize ${STATUS_STYLES[job.status]}`}>
                      {job.status}
                    </Badge>
                  </td>
                  <td className="hidden px-4 py-3.5 tabular-nums text-muted sm:table-cell">{count}</td>
                  <td className="hidden px-4 py-3.5 text-muted lg:table-cell">{formatDate(job.createdAt)}</td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={`/talent/hr/jobs/${job.id}`} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand hover:underline">
                      Manage <ArrowRight size={13} aria-hidden />
                    </Link>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
