import Link from 'next/link'

import { cn } from '@/lib/talent/utils'

export function Logo({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[linear-gradient(135deg,#0060F0,#6A20F0)] text-[13px] font-bold text-white shadow-[0_6px_16px_-8px_rgba(0,96,240,0.9)]">
        R
      </span>
      <span className={cn('text-[15px] font-semibold tracking-[-0.02em]', dark ? 'text-white' : 'text-navy-800')}>
        Rhevix <span className={dark ? 'text-white/60' : 'text-muted'}>Talent</span>
      </span>
    </Link>
  )
}
