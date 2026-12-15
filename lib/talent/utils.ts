import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const dateFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
})

const timeFmt = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Kolkata',
})

export function formatDate(iso: string) {
  return dateFmt.format(new Date(iso))
}

export function formatDateTime(iso: string) {
  return `${dateFmt.format(new Date(iso))} · ${timeFmt.format(new Date(iso))} IST`
}

export function formatTime(iso: string) {
  return `${timeFmt.format(new Date(iso))} IST`
}

export function fromNow(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.round(diff / 60000)
  if (Math.abs(mins) < 60) return mins <= 0 ? 'just now' : `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (Math.abs(hrs) < 24) return hrs <= 0 ? 'in a moment' : `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (Math.abs(days) < 30) return days <= 0 ? 'today' : `${days}d ago`
  return formatDate(iso)
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/** A short, human reference the candidate can quote in email. */
export function reference(id: string) {
  return `RHV-${id.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase()}`
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

/** Interview time zone. Every time HR enters and every time shown is in this zone. */
export const TIME_ZONE = process.env.GOOGLE_TIME_ZONE || 'Asia/Kolkata'

/** Offset of `zone` from UTC at a moment, in minutes. */
function zoneOffsetMinutes(ms: number, zone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value]),
  )
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second)
  return Math.round((asUtc - ms) / 60000)
}

/** "2026-12-15T15:00" typed in the interview time zone, as an ISO instant. Null if invalid. */
export function zonedInputToIso(local: string, zone = TIME_ZONE): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null
  const guess = Date.parse(`${local}:00Z`)
  if (Number.isNaN(guess)) return null
  return new Date(guess - zoneOffsetMinutes(guess, zone) * 60000).toISOString()
}

/** An ISO instant as a datetime-local value in the interview time zone. */
export function toLocalInput(iso: string, zone = TIME_ZONE) {
  const ms = new Date(iso).getTime()
  return new Date(ms + zoneOffsetMinutes(ms, zone) * 60000).toISOString().slice(0, 16)
}

export function atTime(daysFromNow: number, hour: number, minute = 0) {
  const d = new Date()
  d.setDate(d.getDate() + daysFromNow)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

/** Current time in ms. Server components here render per request, so this is read fresh each time. */
export const nowMs = () => Date.now()
