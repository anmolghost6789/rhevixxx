import { Badge } from '@/components/talent/ui/badge'
import { cn } from '@/lib/talent/utils'
import type { ApplicationStatus, InterviewStatus } from '@/lib/talent/types'

const APP_STYLES: Record<ApplicationStatus, string> = {
  active: 'border-brand/20 bg-brand-soft text-brand-dark',
  hold: 'border-amber-300/70 bg-amber-50 text-amber-700',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  selected: 'border-emerald-200 bg-emerald-50 text-emerald-700',
}

const APP_LABELS: Record<ApplicationStatus, string> = {
  active: 'In progress',
  hold: 'On hold',
  rejected: 'Rejected',
  selected: 'Selected',
}

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <Badge variant="outline" className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-medium', APP_STYLES[status])}>
      {APP_LABELS[status]}
    </Badge>
  )
}

const INTERVIEW_STYLES: Record<InterviewStatus, string> = {
  awaiting_slots: 'border-amber-200 bg-amber-50 text-amber-700',
  awaiting_candidate: 'border-amber-200 bg-amber-50 text-amber-700',
  scheduled: 'border-brand/20 bg-brand-soft text-brand-dark',
  completed: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  skipped: 'border-slate-200 bg-slate-50 text-slate-600',
  cancelled: 'border-slate-200 bg-slate-50 text-slate-600',
}

const INTERVIEW_LABELS: Record<InterviewStatus, string> = {
  awaiting_slots: 'To schedule',
  awaiting_candidate: 'To schedule',
  scheduled: 'Scheduled',
  completed: 'Feedback in',
  skipped: 'Skipped',
  cancelled: 'Cancelled',
}

export function InterviewBadge({ status }: { status: InterviewStatus }) {
  return (
    <Badge variant="outline" className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-medium', INTERVIEW_STYLES[status])}>
      {INTERVIEW_LABELS[status]}
    </Badge>
  )
}
