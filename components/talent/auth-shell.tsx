import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

import { Logo } from '@/components/talent/logo'

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_10%,rgba(0,96,240,0.35),transparent_65%),radial-gradient(50%_50%_at_90%_80%,rgba(106,32,240,0.28),transparent_70%)]"
        />
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative max-w-md">
          <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-white/40">Rhevix Talent</p>
          <h1 className="mt-4 text-[34px] leading-tight font-semibold tracking-[-0.035em]">
            Hiring that runs itself, with a human where it matters.
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-white/60">
            Post roles, review applicants, schedule every interview with the right interviewer, and collect structured feedback, with a complete audit trail.
          </p>
        </div>
        <p className="relative text-[11.5px] text-white/35">Rhevix hiring · staff only</p>
      </div>

      <div className="flex flex-col justify-center bg-white px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/talent/login" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
            <ArrowLeft size={13} aria-hidden /> Staff sign in
          </Link>
          {children}
        </div>
      </div>
    </div>
  )
}
