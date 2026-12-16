'use server'

import { randomBytes } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  clearCandidateCookie,
  clearSessionCookie,
  getStaffSession,
  setCandidateCookie,
  setSessionCookie,
} from '@/lib/talent/auth'
import { recordScreening } from '@/lib/talent/apply'
import { appLink, candidatePortalLink, emailConfigured, queueEmail, rejected as rejectedEmail, selected as selectedEmail } from '@/lib/talent/email'
import { hashPassword, verifyPassword } from '@/lib/talent/passwords'
import { emitEvent } from '@/lib/talent/events'
import { createInterviewEvent, filterFreeSlots, googleConfigured, recruitmentEmail, sendViaGmail } from '@/lib/talent/google'
import { clearGoogleToken, saveIntegration } from '@/lib/talent/integrations'
import {
  applyFeedbackRules,
  advanceTo,
  openStageInterview,
  scheduleInterview,
  setStatus,
} from '@/lib/talent/pipeline'
import { screenResume } from '@/lib/talent/screening'
import { applicationById, DEMO_PASSWORD, jobById, logEvent, newId, readStore, writeStore } from '@/lib/talent/store'
import type { FeedbackDecision, StageNumber } from '@/lib/talent/types'
import { zonedInputToIso } from '@/lib/talent/utils'

function refresh(applicationId?: string) {
  revalidatePath('/talent/hr')
  revalidatePath('/talent/hr/jobs')
  revalidatePath('/talent/interviewer')
  revalidatePath('/careers/portal')
  if (applicationId) {
    revalidatePath(`/talent/hr/applications/${applicationId}`)
    revalidatePath(`/talent/interviewer/${applicationId}`)
  }
}

/* ---------------------------------------------------------------- auth ---- */

export async function signIn(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase()
  const password = String(formData.get('password') || '')
  const store = await readStore()
  const user = store.users.find((u) => u.email.toLowerCase() === email)
  const passwordOk = user
    ? user.passwordHash
      ? verifyPassword(password, user.passwordHash)
      : Boolean(DEMO_PASSWORD) && password === DEMO_PASSWORD
    : false

  if (!user || !passwordOk) {
    redirect('/talent/login?error=1')
  }

  await setSessionCookie({
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ver: user.sessionVersion ?? 0,
  })
  redirect(user.role === 'hr' ? '/talent/hr' : '/talent/interviewer')
}

/**
 * Sends a one-time reset link to a staff account. The reply is always the same,
 * so the form cannot be used to check which work emails exist.
 */
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase()
  if (!email) redirect('/talent/forgot-password?error=email')

  const store = await readStore()
  const user = store.users.find((u) => u.email.toLowerCase() === email)
  let demoLink: string | null = null

  if (user) {
    const token = randomBytes(32).toString('hex')
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 30 * 60_000)
    store.resetTokens = (store.resetTokens || []).filter((t) => t.userId !== user.id || t.usedAt)
    store.resetTokens.push({
      token,
      userId: user.id,
      email: user.email,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      usedAt: null,
    })

    const link = appLink(`/talent/reset-password?token=${token}`)
    await queueEmail(store, {
      to: user.email,
      kind: 'password_reset',
      subject: 'Reset your Rhevix Talent password',
      body: `Hi ${user.name.split(' ')[0]},

Someone asked to reset the password for your Rhevix Talent account.

Set a new password here: ${link}

The link works once and expires in 30 minutes.

If this was not you, ignore this email. Your password stays the same.`,
    })
    logEvent(store, {
      applicationId: 'settings',
      actor: 'System',
      kind: 'note',
      message: `Password reset requested for ${user.email}.`,
    })

    // Without an email provider in local/preview environments, show the link so
    // the flow can be tested. Never expose reset tokens in Vercel production.
    if (!emailConfigured() && process.env.VERCEL_ENV !== 'production') demoLink = link

    await writeStore(store)
  }

  redirect(`/talent/forgot-password?sent=1${demoLink ? `&link=${encodeURIComponent(demoLink)}` : ''}`)
}

export async function resetPassword(formData: FormData) {
  const token = String(formData.get('token') || '')
  const password = String(formData.get('password') || '')
  const confirm = String(formData.get('confirm') || '')
  const back = `/talent/reset-password?token=${encodeURIComponent(token)}`

  if (password.length < 8) redirect(`${back}&error=short`)
  if (password !== confirm) redirect(`${back}&error=mismatch`)

  const store = await readStore()
  const record = (store.resetTokens || []).find((t) => t.token === token)
  if (!record || record.usedAt) redirect('/talent/reset-password?error=invalid')
  if (new Date(record.expiresAt).getTime() < Date.now()) redirect('/talent/reset-password?error=expired')

  const user = store.users.find((u) => u.id === record.userId)
  if (!user) redirect('/talent/reset-password?error=invalid')

  user.passwordHash = hashPassword(password)
  user.sessionVersion = (user.sessionVersion ?? 0) + 1
  record.usedAt = new Date().toISOString()
  logEvent(store, {
    applicationId: 'settings',
    actor: user.name,
    kind: 'note',
    message: `Password changed for ${user.email}.`,
  })
  await writeStore(store)

  redirect('/talent/login?reset=1')
}

export async function signOut() {
  await clearSessionCookie()
  redirect('/talent/login')
}

export async function candidateLookup(formData: FormData) {
  const email = String(formData.get('email') || '').trim().toLowerCase()
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/careers/portal?sent=1')
  }

  const store = await readStore()
  const hasApplication = store.applications.some((a) => a.email.toLowerCase() === email)
  let demoLink: string | null = null

  if (hasApplication) {
    const token = randomBytes(32).toString('hex')
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 30 * 60_000)
    store.candidateTokens = (store.candidateTokens || []).filter((t) => {
      if (t.email.toLowerCase() === email && !t.usedAt) return false
      return new Date(t.expiresAt).getTime() > now.getTime()
    })
    store.candidateTokens.push({
      token,
      email,
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      usedAt: null,
    })

    const link = appLink(`/careers/portal?token=${token}`)
    await queueEmail(store, candidatePortalLink(email, link))

    if (!emailConfigured() && process.env.VERCEL_ENV !== 'production') {
      demoLink = link
    }

    await writeStore(store)
  }

  redirect(`/careers/portal?sent=1${demoLink ? `&link=${encodeURIComponent(demoLink)}` : ''}`)
}

export async function verifyCandidateToken(formData: FormData) {
  const token = String(formData.get('token') || '').trim()
  if (!token) redirect('/careers/portal?error=token')

  const store = await readStore()
  const record = (store.candidateTokens || []).find((t) => t.token === token)
  if (!record || record.usedAt) redirect('/careers/portal?error=token')
  if (new Date(record.expiresAt).getTime() < Date.now()) redirect('/careers/portal?error=token')

  record.usedAt = new Date().toISOString()
  await writeStore(store)
  await setCandidateCookie(record.email)
  redirect('/careers/portal')
}

export async function candidateSignOut() {
  await clearCandidateCookie()
  redirect('/careers')
}

/* --------------------------------------------------------- interviewer ---- */

async function requireInterviewer() {
  const session = await getStaffSession()
  if (!session || session.role !== 'interviewer') redirect('/talent/login')
  return session
}

export async function submitFeedback(interviewId: string, formData: FormData) {
  const session = await requireInterviewer()
  const store = await readStore()
  const interview = store.interviews.find((i) => i.id === interviewId)
  if (!interview || interview.interviewerId !== session.userId) redirect('/talent/interviewer')
  const app = applicationById(store, interview.applicationId)!
  const job = jobById(store, app.jobId)!

  const decision = String(formData.get('decision') || '') as FeedbackDecision
  const rating = Number(formData.get('rating') || 0)
  if (!['pass', 'fail', 'hold'].includes(decision) || rating < 1 || rating > 5) {
    redirect(`/talent/interviewer/${app.id}?error=feedback`)
  }
  if (interview.status !== 'scheduled' && interview.status !== 'completed') {
    redirect(`/talent/interviewer/${app.id}?error=notscheduled`)
  }

  await applyFeedbackRules(store, app, job, interview, {
    decision,
    rating,
    strengths: String(formData.get('strengths') || '').trim(),
    concerns: String(formData.get('concerns') || '').trim(),
    notes: String(formData.get('notes') || '').trim(),
    interviewerId: session.userId,
    submittedAt: new Date().toISOString(),
  })

  await writeStore(store)
  refresh(app.id)
  redirect('/talent/interviewer?feedback=1')
}

/* ---------------------------------------------------------------- hr ----- */

async function requireHr() {
  const session = await getStaffSession()
  if (!session || session.role !== 'hr') redirect('/talent/login')
  return session
}

export async function hrUpdateApplication(applicationId: string, formData: FormData) {
  const session = await requireHr()
  const store = await readStore()
  const app = applicationById(store, applicationId)
  if (!app) redirect('/talent/hr')
  const job = jobById(store, app.jobId)!
  const intent = String(formData.get('intent') || '')
  const pending = store.interviews.filter(
    (i) => i.applicationId === app.id && (i.status === 'awaiting_slots' || i.status === 'awaiting_candidate' || i.status === 'scheduled'),
  )

  if (intent === 'advance') {
    if (app.stage >= 4) {
      setStatus(store, app, 'selected', session.name, 'Selected by HR override.')
      emitEvent(store, 'candidate.shortlisted', { applicationId: app.id, detail: 'Selected by HR' })
      await queueEmail(store, selectedEmail(app, job))
    } else {
      for (const i of pending) i.status = 'skipped'
      await advanceTo(store, app, job, (app.stage + 1) as StageNumber, session.name, {
        notifyCandidate: true,
        reason: 'Moved forward by HR.',
      })
    }
  }

  if (intent === 'back') {
    if (app.stage > 1) {
      for (const i of pending) i.status = 'cancelled'
      await advanceTo(store, app, job, (app.stage - 1) as StageNumber, session.name, {
        notifyCandidate: false,
        reason: 'Moved back by HR for a repeat interview.',
      })
    }
  }

  if (intent === 'skip') {
    const current = pending.find((i) => i.stage === app.stage)
    if (current) current.status = 'skipped'
    if (app.stage < 4) {
      await advanceTo(store, app, job, (app.stage + 1) as StageNumber, session.name, {
        notifyCandidate: true,
        reason: 'Stage skipped by HR.',
      })
    } else {
      setStatus(store, app, 'selected', session.name, 'Final stage skipped and selected by HR.')
      await queueEmail(store, selectedEmail(app, job))
    }
  }

  if (intent === 'reject') {
    for (const i of pending) i.status = 'cancelled'
    setStatus(store, app, 'rejected', session.name, 'Rejected by HR.')
    emitEvent(store, 'candidate.rejected', { applicationId: app.id, detail: 'Rejected by HR' })
    await queueEmail(store, rejectedEmail(app, job, String(formData.get('reason') || '')))
  }

  if (intent === 'hold') {
    setStatus(store, app, 'hold', session.name, 'Placed on hold by HR.')
  }

  if (intent === 'restore') {
    setStatus(store, app, 'active', session.name, 'Reactivated by HR.')
    const open = store.interviews.find(
      (i) => i.applicationId === app.id && i.stage === app.stage && i.status !== 'cancelled' && i.status !== 'skipped',
    )
    if (!open) {
      await openStageInterview(store, app, job, app.stage, { actor: session.name, reason: 'Interview reopened by HR.' })
    }
  }

  if (intent === 'note') {
    const message = String(formData.get('note') || '').trim()
    if (message) logEvent(store, { applicationId: app.id, actor: session.name, kind: 'note', message })
  }

  await writeStore(store)
  refresh(app.id)
  redirect(`/talent/hr/applications/${app.id}`)
}

/**
 * HR picks the interviewer, date, time and length for the current stage. The
 * time is entered in the interview time zone (IST by default).
 */
export async function hrScheduleInterview(applicationId: string, formData: FormData) {
  const session = await requireHr()
  const store = await readStore()
  const app = applicationById(store, applicationId)
  if (!app) redirect('/talent/hr/applications')
  const job = jobById(store, app.jobId)!
  const back = `/talent/hr/applications/${app.id}`

  const interviewerId = String(formData.get('interviewerId') || '')
  const start = zonedInputToIso(String(formData.get('start') || ''))
  const minutes = Number(formData.get('minutes') || 45)
  if (!store.users.some((u) => u.id === interviewerId && u.role === 'interviewer')) redirect(`${back}?schedule=interviewer`)
  if (!start || new Date(start).getTime() < Date.now() + 5 * 60000) redirect(`${back}?schedule=time`)
  if (![30, 45, 60, 90].includes(minutes)) redirect(`${back}?schedule=time`)
  if (app.status !== 'active') redirect(`${back}?schedule=status`)

  // Use the open interview for this stage, or open one now.
  let interview = store.interviews.find(
    (i) => i.applicationId === app.id && i.stage === app.stage && ['awaiting_slots', 'awaiting_candidate', 'scheduled'].includes(i.status),
  )
  if (!interview) interview = await openStageInterview(store, app, job, app.stage, { interviewerId, actor: session.name })
  if (!interview) redirect(`${back}?schedule=interviewer`)

  // With Google connected, refuse a time the interviewer is already busy for.
  const interviewer = store.users.find((u) => u.id === interviewerId)!
  if (googleConfigured() && formData.get('ignoreBusy') !== 'on') {
    const free = await filterFreeSlots(interviewer.email, [start], minutes)
    if (free.length === 0) redirect(`${back}?schedule=busy`)
  }

  const result = await scheduleInterview(store, app, job, interview, { interviewerId, start, minutes, actor: session.name })
  if (!result.ok) redirect(`${back}?schedule=${result.error}`)

  await writeStore(store)
  refresh(app.id)
  redirect(`${back}?schedule=done`)
}

export async function hrScreenApplication(applicationId: string) {
  const session = await requireHr()
  const store = await readStore()
  const app = applicationById(store, applicationId)
  if (!app) redirect('/talent/hr/applications')
  const job = jobById(store, app.jobId)
  if (!job) redirect('/talent/hr/applications')

  app.screening = await screenResume({ app, job, by: session.name })
  recordScreening(store, app, session.name)

  await writeStore(store)
  refresh(app.id)
  redirect(`/talent/hr/applications/${app.id}?screening=${app.screening.status}`)
}

export async function saveJob(formData: FormData) {
  const session = await requireHr()
  const store = await readStore()
  let id = String(formData.get('id') || '')
  const existing = id ? jobById(store, id) : undefined
  const lines = (key: string) =>
    String(formData.get(key) || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)

  const title = String(formData.get('title') || '').trim()
  if (!title) redirect('/talent/hr/jobs?error=title')

  const stageInterviewers: Record<string, string> = {}
  for (const n of [1, 2, 3, 4]) {
    stageInterviewers[String(n)] = String(formData.get(`stage${n}`) || '')
  }

  const data = {
    title,
    team: String(formData.get('team') || '').trim() || 'General',
    location: String(formData.get('location') || '').trim() || 'Pune, India',
    mode: (String(formData.get('mode') || 'Hybrid') as 'Remote' | 'Hybrid' | 'On-site'),
    employment: (String(formData.get('employment') || 'Full-time') as 'Full-time' | 'Contract'),
    experience: String(formData.get('experience') || '').trim() || '4+ years',
    summary: String(formData.get('summary') || '').trim(),
    responsibilities: lines('responsibilities'),
    requirements: lines('requirements'),
    status: (String(formData.get('status') || 'draft') as 'draft' | 'published' | 'closed'),
    stageInterviewers,
  }

  if (existing) {
    Object.assign(existing, data)
    logEvent(store, {
      applicationId: `job:${existing.id}`,
      actor: session.name,
      kind: 'job',
      message: `Role updated: ${existing.title} (${existing.status}).`,
    })
  } else {
    const job = { id: newId('j'), createdAt: new Date().toISOString(), ...data }
    store.jobs.unshift(job)
    id = job.id
  }

  await writeStore(store)
  revalidatePath('/talent/hr/jobs')
  revalidatePath('/careers')
  revalidatePath('/talent/hr')
  redirect(`/talent/hr/jobs/${id}?saved=1`)
}

export async function setJobStatus(jobId: string, formData: FormData) {
  await requireHr()
  const store = await readStore()
  const job = jobById(store, jobId)
  if (!job) redirect('/talent/hr/jobs')
  const status = String(formData.get('status') || '')
  if (status === 'draft' || status === 'published' || status === 'closed') {
    job.status = status
  }
  await writeStore(store)
  revalidatePath('/careers')
  revalidatePath('/talent/hr/jobs')
  revalidatePath(`/talent/hr/jobs/${jobId}`)
  redirect(`/talent/hr/jobs/${jobId}`)
}

export async function forceSignOutAll() {
  const session = await requireHr()
  const store = await readStore()
  const user = store.users.find((u) => u.id === session.userId)
  if (user) {
    user.sessionVersion = (user.sessionVersion ?? 0) + 1
    await writeStore(store)
  }
  await clearSessionCookie()
  redirect('/talent/login')
}

/* ----------------------------------------------------------- settings ---- */

export async function saveGoogleCredentials(formData: FormData) {
  await requireHr()
  const clientId = String(formData.get('clientId') || '').trim()
  const clientSecret = String(formData.get('clientSecret') || '').trim()
  if (!clientId || !clientSecret) redirect('/talent/secret?notice=missing-credentials')
  let saved = true
  try {
    await saveIntegration({ clientId, clientSecret })
  } catch {
    saved = false
  }
  if (!saved) redirect('/talent/secret?notice=read-only')
  redirect('/talent/secret?notice=credentials-saved')
}

export async function disconnectGoogle() {
  await requireHr()
  await clearGoogleToken()
  redirect('/talent/secret?notice=disconnected')
}

export async function sendTestEmail(formData: FormData) {
  const session = await requireHr()
  const to = String(formData.get('to') || '').trim()
  if (!to || !to.includes('@')) redirect('/talent/secret?notice=bad-address')
  if (!googleConfigured()) redirect('/talent/secret?notice=not-configured')

  const escape = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const sent = await sendViaGmail({
    to,
    subject: 'Test email from Rhevix Talent',
    html: `<div style="font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#001030">
<p style="margin:0 0 12px">This is a test from Rhevix Talent.</p>
<p style="margin:0 0 12px">The recruitment mailbox <strong>${escape(recruitmentEmail())}</strong> can send email through the Gmail API.</p>
<p style="margin:0;font-size:12px;color:#5D6B85">Sent by ${escape(session.name)} from the credentials page.</p>
</div>`,
  })

  const store = await readStore()
  store.emails.unshift({
    id: newId('em'),
    to,
    subject: 'Test email from Rhevix Talent',
    body: `Test email sent from the credentials page by ${session.name}.`,
    at: new Date().toISOString(),
    kind: 'test',
    sent,
  })
  logEvent(store, {
    applicationId: 'settings',
    actor: session.name,
    kind: 'email',
    message: sent ? `Test email sent to ${to}.` : `Test email to ${to} failed.`,
  })
  await writeStore(store)

  redirect(`/talent/secret?notice=${sent ? 'email-sent' : 'email-failed'}`)
}

export async function testCalendarEvent(formData: FormData) {
  const session = await requireHr()
  if (!googleConfigured()) redirect('/talent/secret?notice=not-configured')

  const attendee = String(formData.get('to') || '').trim()
  const rawStart = String(formData.get('start') || '')
  const start = rawStart ? new Date(rawStart) : new Date(Date.now() + 60 * 60_000)
  if (Number.isNaN(start.getTime())) redirect('/talent/secret?notice=bad-time')

  const attendees = [recruitmentEmail()]
  if (attendee && attendee.includes('@')) attendees.push(attendee)

  const eventId = await createInterviewEvent({
    summary: 'Rhevix Talent — test interview event',
    description: 'A test event created from the Rhevix Talent credentials page. No candidate is attached.',
    start: start.toISOString(),
    attendees,
  })

  const store = await readStore()
  logEvent(store, {
    applicationId: 'settings',
    actor: session.name,
    kind: 'interview',
    message: eventId ? 'Test calendar event created with a Meet link.' : 'Test calendar event failed.',
  })
  await writeStore(store)

  redirect(eventId ? `/talent/secret?notice=event-created&detail=${encodeURIComponent(eventId)}` : '/talent/secret?notice=event-failed')
}
