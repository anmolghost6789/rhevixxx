import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import { getSupabaseAdmin, RESUMES_BUCKET, supabaseConfigured } from './supabase'
import type {
  Application,
  CandidateAccessToken,
  Feedback,
  InterviewRecord,
  Job,
  PasswordResetToken,
  Store,
  TimelineEvent,
  User,
  WorkflowEvent,
} from './types'

// Serverless hosts (Vercel, AWS Lambda, Netlify) mount process.cwd() read-only,
// so default to the writable temp directory when DATA_DIR is not set.
// When NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set, Supabase
// is used automatically instead of the local file store.
const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
    ? path.join(os.tmpdir(), 'rhevix-data')
    : path.join(process.cwd(), '.data'))
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
const STORE_FILE = path.join(DATA_DIR, 'store.json')

let cache: Store | null = null
let cacheMtime = 0

export function newId(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`
}

async function fileMtime() {
  try {
    return (await fs.stat(STORE_FILE)).mtimeMs
  } catch {
    return 0
  }
}

export async function readStore(): Promise<Store> {
  if (supabaseConfigured()) {
    return readStoreFromSupabase()
  }

  const mtime = await fileMtime()
  if (cache && mtime === cacheMtime) return cache
  try {
    cache = JSON.parse(await fs.readFile(STORE_FILE, 'utf8')) as Store
    cacheMtime = mtime
  } catch {
    cache = seedStore()
    try {
      await writeStore(cache)
    } catch (err) {
      console.error('[store] Could not persist seeded store; using in-memory copy', err)
    }
  }
  return cache!
}

export async function writeStore(store: Store) {
  if (supabaseConfigured()) {
    await writeStoreToSupabase(store)
    return
  }

  cache = store
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(STORE_FILE, JSON.stringify(store, null, 2))
  cacheMtime = await fileMtime()
}

export function userById(store: Store, id: string) {
  return store.users.find((u) => u.id === id)
}

export function jobById(store: Store, id: string) {
  return store.jobs.find((j) => j.id === id)
}

export function applicationById(store: Store, id: string) {
  return store.applications.find((a) => a.id === id)
}

export function interviewsFor(store: Store, applicationId: string) {
  return store.interviews.filter((i) => i.applicationId === applicationId).sort((a, b) => a.stage - b.stage)
}

export function currentInterview(store: Store, applicationId: string) {
  const app = applicationById(store, applicationId)
  if (!app) return undefined
  return store.interviews
    .filter((i) => i.applicationId === applicationId && i.stage === app.stage)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
}

export async function saveUpload(file: File) {
  const safe = path.basename(file.name).replace(/[^a-z0-9._-]/gi, '_').slice(-80) || 'resume.pdf'
  const name = `${Date.now()}-${randomUUID().slice(0, 8)}-${safe}`
  const bytes = Buffer.from(await file.arrayBuffer())

  const sb = getSupabaseAdmin()
  if (sb) {
    const { error } = await sb.storage.from(RESUMES_BUCKET).upload(name, bytes, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    })
    if (error) throw new Error(`Failed to upload resume to storage: ${error.message}`)
    return name
  }

  await fs.mkdir(UPLOAD_DIR, { recursive: true })
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes)
  return name
}

export async function readUpload(resumeFile: string): Promise<Buffer | null> {
  const safeName = path.basename(resumeFile)
  if (!safeName || safeName !== resumeFile) return null

  const sb = getSupabaseAdmin()
  if (sb) {
    const { data, error } = await sb.storage.from(RESUMES_BUCKET).download(safeName)
    if (error || !data) return null
    return Buffer.from(await data.arrayBuffer())
  }

  const root = path.resolve(UPLOAD_DIR)
  const resolved = path.resolve(root, safeName)
  if (!resolved.startsWith(root + path.sep)) return null
  try {
    return await fs.readFile(resolved)
  } catch {
    return null
  }
}

export function logEvent(
  store: Store,
  input: { applicationId: string; actor: string; kind: TimelineEvent['kind']; message: string; at?: string },
) {
  store.events.unshift({
    id: newId('ev'),
    applicationId: input.applicationId,
    actor: input.actor,
    kind: input.kind,
    message: input.message,
    at: input.at ?? new Date().toISOString(),
  })
}

/**
 * Demo password for seeded staff accounts that do not yet have passwordHash.
 * Disabled in Vercel production unless DEMO_PASSWORD is explicitly configured.
 */
export const DEMO_PASSWORD =
  process.env.DEMO_PASSWORD ||
  (process.env.VERCEL_ENV === 'production' ? '' : 'rhevix-demo')

/**
 * First run: staff accounts only. No sample jobs, applicants or interviews:
 * HR posts real roles from /talent/hr/jobs.
 */
function seedStore(): Store {
  const users: User[] = [
    { id: 'u-asha', name: 'Asha Kulkarni', email: 'hr@rhevix.com', role: 'hr', title: 'Talent Lead', sessionVersion: 0 },
    { id: 'u-maya', name: 'Maya Johnson', email: 'maya@rhevix.com', role: 'interviewer', title: 'Principal AI Engineer', sessionVersion: 0 },
    { id: 'u-ravi', name: 'Ravi Menon', email: 'ravi@rhevix.com', role: 'interviewer', title: 'Staff Backend Engineer', sessionVersion: 0 },
    { id: 'u-lea', name: 'Lea Fontaine', email: 'lea@rhevix.com', role: 'interviewer', title: 'Consulting Lead', sessionVersion: 0 },
  ]

  return {
    users,
    jobs: [],
    applications: [],
    interviews: [],
    events: [],
    emails: [],
    workflowEvents: [],
    resetTokens: [],
    candidateTokens: [],
  }
}

/* ----------------------------------------------------------- Supabase ---- */

type ProfileRow = {
  id: string
  full_name: string
  email: string
  role: User['role']
  title: string | null
  password_hash: string | null
  session_version: number | null
}

type JobRow = {
  id: string
  title: string
  team: string
  location: string
  mode: Job['mode']
  employment: Job['employment']
  experience: string
  summary: string
  responsibilities: string[]
  requirements: string[]
  status: Job['status']
  stage_interviewers: Record<string, string> | null
  created_at: string
}

type ApplicationRow = {
  id: string
  job_id: string
  name: string
  email: string
  phone: string
  location: string | null
  linkedin: string | null
  notice: string | null
  note: string | null
  resume_path: string | null
  resume_name: string | null
  stage: Application['stage']
  status: Application['status']
  screening: Application['screening']
  profile: Application['profile']
  created_at: string
}

type InterviewRow = {
  id: string
  application_id: string
  stage: InterviewRecord['stage']
  interviewer_id: string
  status: InterviewRecord['status']
  slots: string[] | null
  scheduled_for: string | null
  duration_minutes: number | null
  calendar_event_id: string | null
  reminder_sent_at: string | null
  created_at: string
  updated_at: string
}

type FeedbackRow = {
  interview_id: string
  interviewer_id: string
  decision: Feedback['decision']
  rating: number
  strengths: string | null
  concerns: string | null
  notes: string | null
  created_at: string
}

type EventRow = {
  id: string
  application_id: string
  created_at: string
  actor: string
  kind: TimelineEvent['kind']
  message: string
}

type EmailRow = {
  id: string
  to_email: string
  subject: string
  body: string
  created_at: string
  kind: string
  application_id: string | null
  sent: boolean
}

type WorkflowRow = {
  id: string
  name: WorkflowEvent['name']
  application_id: string
  detail: string
  created_at: string
}

type ResetTokenRow = {
  token: string
  user_id: string
  email: string
  created_at: string
  expires_at: string
  used_at: string | null
}

type CandidateTokenRow = {
  token: string
  email: string
  created_at: string
  expires_at: string
  used_at: string | null
}

function mustOk(label: string, error: { message: string } | null) {
  if (error) throw new Error(`[supabase:${label}] ${error.message}`)
}

async function readStoreFromSupabase(): Promise<Store> {
  const sb = getSupabaseAdmin()!

  const [
    profilesRes,
    jobsRes,
    appsRes,
    interviewsRes,
    feedbackRes,
    eventsRes,
    emailsRes,
    wfRes,
    resetRes,
    candRes,
  ] = await Promise.all([
    sb.from('profiles').select('*'),
    sb.from('jobs').select('*').order('created_at', { ascending: false }),
    sb.from('applications').select('*').order('created_at', { ascending: false }),
    sb.from('interviews').select('*').order('created_at', { ascending: false }),
    sb.from('feedback').select('*'),
    sb.from('timeline_events').select('*').order('created_at', { ascending: false }),
    sb.from('email_outbox').select('*').order('created_at', { ascending: false }),
    sb.from('workflow_events').select('*').order('created_at', { ascending: false }),
    sb.from('password_reset_tokens').select('*'),
    sb.from('candidate_access_tokens').select('*'),
  ])

  mustOk('profiles', profilesRes.error)
  mustOk('jobs', jobsRes.error)
  mustOk('applications', appsRes.error)
  mustOk('interviews', interviewsRes.error)
  mustOk('feedback', feedbackRes.error)
  mustOk('timeline_events', eventsRes.error)
  mustOk('email_outbox', emailsRes.error)
  mustOk('workflow_events', wfRes.error)
  mustOk('password_reset_tokens', resetRes.error)
  mustOk('candidate_access_tokens', candRes.error)

  const profileRows = (profilesRes.data ?? []) as ProfileRow[]
  if (profileRows.length === 0) {
    const seeded = seedStore()
    await writeStoreToSupabase(seeded)
    return seeded
  }

  const feedbackByInterview = new Map<string, Feedback>()
  for (const f of (feedbackRes.data ?? []) as FeedbackRow[]) {
    feedbackByInterview.set(f.interview_id, {
      decision: f.decision,
      rating: f.rating,
      strengths: f.strengths ?? '',
      concerns: f.concerns ?? '',
      notes: f.notes ?? '',
      interviewerId: f.interviewer_id,
      submittedAt: f.created_at,
    })
  }

  return {
    users: profileRows.map((p) => ({
      id: p.id,
      name: p.full_name,
      email: p.email,
      role: p.role,
      title: p.title ?? '',
      passwordHash: p.password_hash ?? undefined,
      sessionVersion: p.session_version ?? 0,
    })),
    jobs: ((jobsRes.data ?? []) as JobRow[]).map((j) => ({
      id: j.id,
      title: j.title,
      team: j.team,
      location: j.location,
      mode: j.mode,
      employment: j.employment,
      experience: j.experience,
      summary: j.summary,
      responsibilities: j.responsibilities ?? [],
      requirements: j.requirements ?? [],
      status: j.status,
      createdAt: j.created_at,
      stageInterviewers: j.stage_interviewers ?? {},
    })),
    applications: ((appsRes.data ?? []) as ApplicationRow[]).map((a) => ({
      id: a.id,
      jobId: a.job_id,
      name: a.name,
      email: a.email,
      phone: a.phone,
      location: a.location ?? '',
      linkedin: a.linkedin ?? '',
      notice: a.notice ?? '',
      note: a.note ?? '',
      resumeFile: a.resume_path,
      resumeName: a.resume_name ?? '',
      stage: a.stage,
      status: a.status,
      createdAt: a.created_at,
      screening: a.screening ?? null,
      profile: a.profile ?? undefined,
    })),
    interviews: ((interviewsRes.data ?? []) as InterviewRow[]).map((i) => ({
      id: i.id,
      applicationId: i.application_id,
      stage: i.stage,
      interviewerId: i.interviewer_id,
      status: i.status,
      slots: i.slots ?? [],
      scheduledFor: i.scheduled_for,
      durationMinutes: i.duration_minutes ?? undefined,
      calendarEventId: i.calendar_event_id,
      reminderSentAt: i.reminder_sent_at,
      feedback: feedbackByInterview.get(i.id) ?? null,
      createdAt: i.created_at,
      updatedAt: i.updated_at,
    })),
    events: ((eventsRes.data ?? []) as EventRow[]).map((e) => ({
      id: e.id,
      applicationId: e.application_id,
      at: e.created_at,
      actor: e.actor,
      kind: e.kind,
      message: e.message,
    })),
    emails: ((emailsRes.data ?? []) as EmailRow[]).map((m) => ({
      id: m.id,
      to: m.to_email,
      subject: m.subject,
      body: m.body,
      at: m.created_at,
      kind: m.kind,
      applicationId: m.application_id ?? undefined,
      sent: m.sent,
    })),
    workflowEvents: ((wfRes.data ?? []) as WorkflowRow[]).map((w) => ({
      id: w.id,
      name: w.name,
      applicationId: w.application_id,
      detail: w.detail,
      at: w.created_at,
    })),
    resetTokens: ((resetRes.data ?? []) as ResetTokenRow[]).map((t): PasswordResetToken => ({
      token: t.token,
      userId: t.user_id,
      email: t.email,
      createdAt: t.created_at,
      expiresAt: t.expires_at,
      usedAt: t.used_at,
    })),
    candidateTokens: ((candRes.data ?? []) as CandidateTokenRow[]).map((t): CandidateAccessToken => ({
      token: t.token,
      email: t.email,
      createdAt: t.created_at,
      expiresAt: t.expires_at,
      usedAt: t.used_at,
    })),
  }
}

async function writeStoreToSupabase(store: Store) {
  const sb = getSupabaseAdmin()!

  if (store.users.length) {
    const { error } = await sb.from('profiles').upsert(
      store.users.map((u) => ({
        id: u.id,
        full_name: u.name,
        email: u.email,
        role: u.role,
        title: u.title || null,
        password_hash: u.passwordHash ?? null,
        session_version: u.sessionVersion ?? 0,
      })),
      { onConflict: 'id' },
    )
    mustOk('profiles.upsert', error)
  }

  if (store.jobs.length) {
    const { error } = await sb.from('jobs').upsert(
      store.jobs.map((j) => ({
        id: j.id,
        title: j.title,
        team: j.team,
        location: j.location,
        mode: j.mode,
        employment: j.employment,
        experience: j.experience,
        summary: j.summary,
        responsibilities: j.responsibilities,
        requirements: j.requirements,
        status: j.status,
        stage_interviewers: j.stageInterviewers,
        created_at: j.createdAt,
      })),
      { onConflict: 'id' },
    )
    mustOk('jobs.upsert', error)
  }

  if (store.applications.length) {
    const { error } = await sb.from('applications').upsert(
      store.applications.map((a) => ({
        id: a.id,
        job_id: a.jobId,
        name: a.name,
        email: a.email,
        phone: a.phone,
        location: a.location || null,
        linkedin: a.linkedin || null,
        notice: a.notice || null,
        note: a.note || null,
        resume_path: a.resumeFile,
        resume_name: a.resumeName || null,
        stage: a.stage,
        status: a.status,
        screening: a.screening ?? null,
        profile: a.profile ?? {},
        created_at: a.createdAt,
      })),
      { onConflict: 'id' },
    )
    mustOk('applications.upsert', error)
  }

  if (store.interviews.length) {
    const { error } = await sb.from('interviews').upsert(
      store.interviews.map((i) => ({
        id: i.id,
        application_id: i.applicationId,
        stage: i.stage,
        interviewer_id: i.interviewerId,
        status: i.status,
        slots: i.slots,
        scheduled_for: i.scheduledFor,
        duration_minutes: i.durationMinutes ?? 45,
        calendar_event_id: i.calendarEventId ?? null,
        reminder_sent_at: i.reminderSentAt ?? null,
        created_at: i.createdAt,
        updated_at: i.updatedAt,
      })),
      { onConflict: 'id' },
    )
    mustOk('interviews.upsert', error)

    const feedbackRows = store.interviews
      .filter((i): i is InterviewRecord & { feedback: Feedback } => Boolean(i.feedback))
      .map((i) => ({
        interview_id: i.id,
        interviewer_id: i.feedback.interviewerId,
        decision: i.feedback.decision,
        rating: i.feedback.rating,
        strengths: i.feedback.strengths || null,
        concerns: i.feedback.concerns || null,
        notes: i.feedback.notes || null,
        created_at: i.feedback.submittedAt,
      }))
    if (feedbackRows.length) {
      const { error: fbErr } = await sb.from('feedback').upsert(feedbackRows, { onConflict: 'interview_id' })
      mustOk('feedback.upsert', fbErr)
    }
  }

  if (store.events.length) {
    const { error } = await sb.from('timeline_events').upsert(
      store.events.map((e) => ({
        id: e.id,
        application_id: e.applicationId,
        actor: e.actor,
        kind: e.kind,
        message: e.message,
        created_at: e.at,
      })),
      { onConflict: 'id' },
    )
    mustOk('timeline_events.upsert', error)
  }

  if (store.emails.length) {
    const { error } = await sb.from('email_outbox').upsert(
      store.emails.map((m) => ({
        id: m.id,
        application_id: m.applicationId ?? null,
        to_email: m.to,
        subject: m.subject,
        body: m.body,
        kind: m.kind,
        sent: m.sent,
        created_at: m.at,
      })),
      { onConflict: 'id' },
    )
    mustOk('email_outbox.upsert', error)
  }

  if (store.workflowEvents?.length) {
    const { error } = await sb.from('workflow_events').upsert(
      store.workflowEvents.map((w) => ({
        id: w.id,
        application_id: w.applicationId,
        name: w.name,
        detail: w.detail,
        created_at: w.at,
      })),
      { onConflict: 'id' },
    )
    mustOk('workflow_events.upsert', error)
  }

  const resetTokens = store.resetTokens ?? []
  if (resetTokens.length) {
    const { error } = await sb.from('password_reset_tokens').upsert(
      resetTokens.map((t) => ({
        token: t.token,
        user_id: t.userId,
        email: t.email,
        created_at: t.createdAt,
        expires_at: t.expiresAt,
        used_at: t.usedAt ?? null,
      })),
      { onConflict: 'token' },
    )
    mustOk('password_reset_tokens.upsert', error)
  }
  const expiredResetRes = await sb.from('password_reset_tokens').select('token')
  mustOk('password_reset_tokens.select', expiredResetRes.error)
  const keepReset = new Set(resetTokens.map((t) => t.token))
  const staleReset = ((expiredResetRes.data ?? []) as { token: string }[]).map((r) => r.token).filter((t) => !keepReset.has(t))
  if (staleReset.length) {
    const { error } = await sb.from('password_reset_tokens').delete().in('token', staleReset)
    mustOk('password_reset_tokens.delete', error)
  }

  const candidateTokens = store.candidateTokens ?? []
  if (candidateTokens.length) {
    const { error } = await sb.from('candidate_access_tokens').upsert(
      candidateTokens.map((t) => ({
        token: t.token,
        email: t.email,
        created_at: t.createdAt,
        expires_at: t.expiresAt,
        used_at: t.usedAt ?? null,
      })),
      { onConflict: 'token' },
    )
    mustOk('candidate_access_tokens.upsert', error)
  }
  const existingCandRes = await sb.from('candidate_access_tokens').select('token')
  mustOk('candidate_access_tokens.select', existingCandRes.error)
  const keepCand = new Set(candidateTokens.map((t) => t.token))
  const staleCand = ((existingCandRes.data ?? []) as { token: string }[]).map((r) => r.token).filter((t) => !keepCand.has(t))
  if (staleCand.length) {
    const { error } = await sb.from('candidate_access_tokens').delete().in('token', staleCand)
    mustOk('candidate_access_tokens.delete', error)
  }
}
