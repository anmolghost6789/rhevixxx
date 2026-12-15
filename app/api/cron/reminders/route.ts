import { NextResponse } from 'next/server'

import { interviewReminder, interviewerReminder, queueEmail } from '@/lib/talent/email'
import { logEvent, readStore, writeStore } from '@/lib/talent/store'

export const dynamic = 'force-dynamic'

/**
 * Vercel Cron: hourly reminder pass.
 * Sends one reminder to the candidate and one to the interviewer for every
 * confirmed interview in the next 24 hours that has not been reminded yet.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const bearer = request.headers.get('authorization')
    const isVercelCron = request.headers.get('x-vercel-cron') !== null
    if (bearer !== `Bearer ${secret}` && !isVercelCron) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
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

  await writeStore(store)
  return NextResponse.json({ ok: true, reminded: sent, google: Boolean(process.env.GOOGLE_REFRESH_TOKEN) })
}
