'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Briefcase, CalendarCheck, LayoutGrid, Settings, Users } from 'lucide-react'

import { cn } from '@/lib/talent/utils'

const ITEMS = {
  hr: [
    { href: '/talent/hr', label: 'Overview', icon: LayoutGrid },
    { href: '/talent/hr/jobs', label: 'Job roles', icon: Briefcase },
    { href: '/talent/hr/applications', label: 'Applicants', icon: Users },
    { href: '/talent/hr/settings', label: 'Settings', icon: Settings },
  ],
  interviewer: [
    { href: '/talent/interviewer', label: 'My interviews', icon: CalendarCheck },
  ],
}

export function DashboardNav({ role }: { role: 'hr' | 'interviewer' }) {
  const pathname = usePathname()
  return (
    <nav className="space-y-1" aria-label="Dashboard">
      {ITEMS[role].map(({ href, label, icon: Icon }) => {
        const active = href === '/talent/hr' || href === '/talent/interviewer' ? pathname === href : pathname.startsWith(href)
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition',
              active ? 'bg-white/10 font-medium text-white' : 'text-white/60 hover:bg-white/5 hover:text-white',
            )}
          >
            <Icon size={16} strokeWidth={1.8} aria-hidden />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
