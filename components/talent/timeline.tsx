import { CalendarCheck, FileSearch, FileText, Mail, MessageSquare, Sparkles, UserCheck } from 'lucide-react'

import { formatDateTime } from '@/lib/talent/utils'
import type { TimelineEvent } from '@/lib/talent/types'

const ICONS = {
  apply: FileText,
  stage: Sparkles,
  status: UserCheck,
  interview: CalendarCheck,
  feedback: MessageSquare,
  email: Mail,
  note: MessageSquare,
  job: FileText,
  screening: FileSearch,
}

export function Timeline({ events, limit }: { events: TimelineEvent[]; limit?: number }) {
  const list = typeof limit === 'number' ? events.slice(0, limit) : events
  if (list.length === 0) {
    return <p className="text-[13px] text-muted">No activity yet.</p>
  }
  return (
    <ol className="relative space-y-4 border-l border-line pl-6">
      {list.map((event) => {
        const Icon = ICONS[event.kind] ?? FileText
        return (
          <li key={event.id} className="relative">
            <span className="absolute top-0.5 -left-[34px] grid h-6 w-6 place-items-center rounded-full border border-line bg-white text-muted">
              <Icon size={12} aria-hidden />
            </span>
            <p className="text-[13px] leading-relaxed text-navy-800">{event.message}</p>
            <p className="mt-1 text-[11.5px] text-muted">
              {event.actor} · {formatDateTime(event.at)}
            </p>
          </li>
        )
      })}
    </ol>
  )
}
