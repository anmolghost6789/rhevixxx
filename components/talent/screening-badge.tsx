import { cn } from '@/lib/talent/utils'
import type { CvScreening, CvScreeningBand } from '@/lib/talent/types'

const BANDS: Record<CvScreeningBand, { label: string; className: string }> = {
  strong: { label: 'Strong match', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  possible: { label: 'Possible match', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  weak: { label: 'Weak match', className: 'border-slate-200 bg-slate-50 text-slate-600' },
}

const STATUS_LABEL: Record<Exclude<CvScreening['status'], 'scored'>, string> = {
  not_configured: 'Off',
  no_text: 'No CV text',
  error: 'Error',
}

export function ScreeningBadge({ screening }: { screening?: CvScreening | null }) {
  if (!screening) return <span className="text-[11.5px] text-muted">Not run</span>

  if (screening.status === 'scored' && screening.score !== null) {
    const band = BANDS[screening.band ?? 'possible']
    return (
      <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium', band.className)}>
        {screening.score}/100 · {band.label}
      </span>
    )
  }

  const label = screening.status === 'scored' ? 'No score' : STATUS_LABEL[screening.status]
  return <span className="text-[11.5px] text-muted">{label}</span>
}
