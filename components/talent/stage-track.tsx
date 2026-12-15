import { Check } from 'lucide-react'

import { STAGES, type ApplicationStatus, type StageNumber } from '@/lib/talent/types'
import { cn } from '@/lib/talent/utils'

export function StageTrack({ stage, status, compact = false }: { stage: StageNumber; status: ApplicationStatus; compact?: boolean }) {
  const done = status === 'selected'
  return (
    <ol className="flex items-center gap-1.5" aria-label={`Stage ${stage} of 4`}>
      {STAGES.map((s) => {
        const complete = done || s.n < stage
        const current = !done && s.n === stage
        return (
          <li key={s.n} className="flex flex-1 items-center gap-1.5" title={`Stage ${s.n}: ${s.name}`}>
            <div
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold',
                complete && 'border-brand bg-brand text-white',
                current && 'border-brand bg-brand-soft text-brand',
                !complete && !current && 'border-line bg-white text-muted/70',
              )}
            >
              {complete ? <Check size={12} aria-hidden /> : s.n}
            </div>
            {!compact && (
              <span
                className={cn(
                  'hidden truncate text-[11.5px] lg:block',
                  current ? 'font-medium text-navy-800' : 'text-muted',
                )}
              >
                {s.short}
              </span>
            )}
            <span className={cn('hidden h-px flex-1 bg-line', s.n === 4 && 'lg:hidden')} aria-hidden />
          </li>
        )
      })}
    </ol>
  )
}
