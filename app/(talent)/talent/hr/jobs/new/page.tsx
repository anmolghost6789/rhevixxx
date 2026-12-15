import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { JobForm } from '@/components/talent/job-form'
import { readStore } from '@/lib/talent/store'

export const dynamic = 'force-dynamic'

export default async function NewJobPage() {
  const store = await readStore()
  const interviewers = store.users.filter((u) => u.role === 'interviewer')

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href="/talent/hr/jobs" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
        <ArrowLeft size={13} aria-hidden /> Job roles
      </Link>
      <div className="rounded-card border border-line bg-white p-5 shadow-card sm:p-7">
        <h2 className="text-[22px] font-semibold tracking-[-0.03em] text-navy-800">Create a role</h2>
        <p className="mt-1 text-[13px] text-muted">Publish when you are ready. Draft roles stay off the careers page.</p>
        <div className="mt-6">
          <JobForm interviewers={interviewers} />
        </div>
      </div>
    </div>
  )
}
