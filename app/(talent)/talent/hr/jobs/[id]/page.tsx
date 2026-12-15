import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'

import { JobForm } from '@/components/talent/job-form'
import { StatusBadge } from '@/components/talent/status-badge'
import { SubmitButton } from '@/components/talent/submit-button'
import { setJobStatus } from '@/lib/talent/actions'
import { readStore } from '@/lib/talent/store'
import { stageName } from '@/lib/talent/types'
import { formatDate } from '@/lib/talent/utils'

export const dynamic = 'force-dynamic'

export default async function EditJobPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams])
  const store = await readStore()
  const job = store.jobs.find((j) => j.id === params.id)
  if (!job) notFound()
  const interviewers = store.users.filter((u) => u.role === 'interviewer')
  const applicants = store.applications.filter((a) => a.jobId === job.id)

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Link href="/talent/hr/jobs" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
        <ArrowLeft size={13} aria-hidden /> Job roles
      </Link>

      {searchParams.saved && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">Changes saved.</p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-navy-800">{job.title}</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            {job.team} · Created {formatDate(job.createdAt)} ·{' '}
            <Link href={`/careers/${job.id}`} className="inline-flex items-center gap-0.5 text-brand hover:underline">
              View public page <ArrowUpRight size={12} aria-hidden />
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-line bg-white px-2.5 py-1 text-[11.5px] capitalize text-muted">{job.status}</span>
          <form action={setJobStatus.bind(null, job.id)}>
            <input type="hidden" name="status" value={job.status === 'published' ? 'draft' : 'published'} />
            <SubmitButton size="sm" variant="outline" className="rounded-full">
              {job.status === 'published' ? 'Unpublish' : 'Publish'}
            </SubmitButton>
          </form>
          <form action={setJobStatus.bind(null, job.id)}>
            <input type="hidden" name="status" value="closed" />
            <SubmitButton size="sm" variant="ghost" className="rounded-full text-muted">
              Close role
            </SubmitButton>
          </form>
        </div>
      </div>

      <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-7">
        <h3 className="text-[14px] font-semibold text-navy-800">Job description</h3>
        <div className="mt-5">
          <JobForm job={job} interviewers={interviewers} />
        </div>
      </section>

      <section className="rounded-card border border-line bg-white p-5 shadow-card">
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-navy-800">Applicants ({applicants.length})</h3>
          <Link href="/talent/hr/applications" className="text-[12px] font-medium text-brand hover:underline">
            View all
          </Link>
        </div>
        <div className="mt-3 divide-y divide-line">
          {applicants.map((app) => {
            const interview = store.interviews.find((i) => i.applicationId === app.id && i.stage === app.stage)
            const interviewer = store.users.find((u) => u.id === interview?.interviewerId)
            return (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <Link href={`/talent/hr/applications/${app.id}`} className="text-[13px] font-medium text-navy-800 hover:text-brand">
                    {app.name}
                  </Link>
                  <p className="text-[11.5px] text-muted">
                    Stage {app.stage} · {stageName(app.stage)} · {interviewer?.name ?? 'No interviewer'}
                  </p>
                </div>
                <StatusBadge status={app.status} />
              </div>
            )
          })}
          {applicants.length === 0 && <p className="py-3 text-[12.5px] text-muted">No applications yet.</p>}
        </div>
        <p className="mt-4 border-t border-line pt-3 text-[11.5px] text-muted">
          Stage defaults:{' '}
          {[1, 2, 3, 4].map((n) => {
            const person = store.users.find((u) => u.id === job.stageInterviewers[String(n)])
            return `S${n}: ${person?.name ?? 'Auto'}`
          }).join(' · ')}
        </p>
      </section>
    </div>
  )
}
