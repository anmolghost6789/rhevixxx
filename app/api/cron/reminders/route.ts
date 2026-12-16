import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'

import { interviewReminder, interviewerReminder, queueEmail } from '@/lib/talent/email'
import { logEvent, readStore, writeStore } from '@/lib/talent/store'

export const dynamic = 'force-dynamic'

function isAuthorized(request: Request, secret: string) {
  const bearer = request.headers.get('authorization') || ''
  const expected = `Bearer ${secret}`
  const a = Buffer.from(bearer)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Vercel Cron: daily reminder pass at 09:00 UTC (see vercel.json).
 * Sends one reminder to the candidate and one to the interviewer for every
 * confirmed interview in the next 24 hours that has not been reminded yet.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) {
    if (process.env.VERCEL_ENV === 'production') {
      return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 503 })
    }
  } else if (!isAuthorized(request, secret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const store = await readStore()
  const now = Date.now()
  let sent = 0

  for (const interview of store.interviews) {
    if (interview.status !== 'scheduled' || !interview.scheduledFor || interview.reminderSentAt) continue
    const start = new Date(interview.scheduledFor).getTime()
    const left = start - now
    if (left <= 0 || left > 24 * 60 * 60 * 1000) continue

    const app = store.applications.find((a) => a.id === interview.applicationId)
    const job = app ? store.jobs.find((j) => j.id === app.jobId) : undefined
    const interviewer = store.users.find((u) => u.id === interview.interviewerId)
    if (!app || !job || !interviewer) continue

    await queueEmail(store, interviewReminder(app, job, interview, interviewer))
    await queueEmail(store, interviewerReminder(app, job, interview, interviewer))
    interview.reminderSentAt = new Date().toISOString()
    logEvent(store, {
      applicationId: app.id,
      actor: 'System',
      kind: 'email',
      message: 'Interview reminder sent to the candidate and the interviewer.',
    })
    sent += 1
  }

  if (sent > 0) await writeStore(store)
  return NextResponse.json({ ok: true, reminded: sent, google: Boolean(process.env.GOOGLE_REFRESH_TOKEN) })
}
