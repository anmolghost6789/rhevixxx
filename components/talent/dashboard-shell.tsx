import Link from 'next/link'
import { ExternalLink, LogOut } from 'lucide-react'

import { signOut } from '@/lib/talent/actions'
import { DashboardNav } from '@/components/talent/dashboard-nav'
import { Logo } from '@/components/talent/logo'

export function DashboardShell({
  role,
  name,
  title,
  children,
}: {
  role: 'hr' | 'interviewer'
  name: string
  title: string
  children: React.ReactNode
}) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="hidden bg-navy-900 lg:flex lg:h-dvh lg:flex-col lg:sticky lg:top-0">
        <div className="px-5 pt-6 pb-7">
          <Logo dark />
          <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-white/35">
            {role === 'hr' ? 'Talent operations' : 'Interview console'}
          </p>
        </div>
        <div className="flex-1 px-2.5">
          <DashboardNav role={role} />
        </div>
        <div className="border-t border-white/10 p-3">
          <Link
            href="/careers"
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-[12.5px] text-white/55 transition hover:bg-white/5 hover:text-white"
          >
            <ExternalLink size={14} aria-hidden /> Public careers page
          </Link>
          <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-[12.5px] font-medium text-white">{name}</p>
              <p className="text-[11px] text-white/45">{role === 'hr' ? 'HR' : 'Interviewer'}</p>
            </div>
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-md p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
                aria-label="Sign out"
              >
                <LogOut size={14} aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="lg:hidden">
                <Logo />
              </span>
              <h1 className="hidden text-[14px] font-semibold text-navy-800 lg:block">{title}</h1>
            </div>
            <div className="flex items-center gap-2 lg:hidden">
              <DashboardNav role={role} />
              <form action={signOut}>
                <button className="rounded-md border border-line p-2 text-muted" aria-label="Sign out">
                  <LogOut size={14} aria-hidden />
                </button>
              </form>
            </div>
            <p className="hidden text-[12px] text-muted lg:block">
              {role === 'hr' ? 'Post roles, schedule interviews, decide' : 'Your interviews and feedback'}
            </p>
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  )
}
