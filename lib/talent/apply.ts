import { z } from 'zod'

import { applicationReceived, queueEmail } from './email'
import { emitEvent } from './events'
import { openStageInterview } from './pipeline'
import { BAND_LABEL, screenResume } from './screening'
import { jobById, logEvent, newId, readStore, saveUpload, writeStore } from './store'
import type { Application, Job, Store } from './types'

export const MAX_RESUME_BYTES = 4 * 1024 * 1024
export const RESUME_PATTERN = /\.(pdf|docx?|rtf)$/i

function matchesResumeSignature(bytes: Uint8Array, fileName: string): boolean {
  if (bytes.length < 4) return false
  const ext = fileName.split('.').pop()?.toLowerCase() ?? ''
  if (ext === 'pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 // %PDF
  }
  if (ext === 'docx') {
    return bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) // PK zip
  }
  if (ext === 'doc') {
    return bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 // OLE compound doc
  }
  if (ext === 'rtf') {
    return bytes[0] === 0x7b && bytes[1] === 0x5c && bytes[2] === 0x72 && bytes[3] === 0x74 // {\rt
  }
  return false
}

const years = z.string().trim().regex(/^\d{1,2}(\.\d)?$/)
const optional = (max: number) => z.string().trim().max(max).optional().default('')

const applySchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phone: z.string().trim().min(6).max(24),
  location: z.string().trim().min(2).max(80),
  linkedin: optional(160),
  notice: z.string().trim().min(1).max(40),
  note: optional(1200),
  // Detailed profile from the careers form.
  experienceYears: years,
  relevantYears: years.or(z.literal('')).optional().default(''),
  education: z.string().trim().min(1).max(60),
  currentTitle: optional(80),
  currentCompany: optional(80),
  currentCtc: optional(40),
  expectedCtc: optional(40),
  relocate: optional(30),
  workMode: optional(20),
  institution: optional(120),
  graduationYear: z.string().trim().regex(/^(19[6-9]\d|20[0-3]\d)$/).or(z.literal('')).optional().default(''),
  skills: optional(300),
  github: optional(160),
  portfolio: optional(160),
  source: optional(40),
  referrer: optional(80),
  availability: optional(300),
})

const PROFILE_KEYS = [
  'currentTitle', 'currentCompany', 'experienceYears', 'relevantYears', 'currentCtc', 'expectedCtc', 'relocate', 'workMode',
  'education', 'institution', 'graduationYear', 'skills', 'github', 'portfolio', 'source', 'referrer', 'availability',
] as const

export type ApplyError = 'job' | 'details' | 'resume' | 'size' | 'type'

export type ApplyResult =
  | { ok: true; application: Application; job: Job }
  | { ok: false; error: ApplyError }
  | { ok: false; error: 'duplicate'; email: string }

/** Writes the screening outcome to the activity history. */
export function recordScreening(store: Store, app: Application, actor: string) {
  const screening = app.screening
  if (!screening) return

  if (screening.status === 'scored' && screening.score !== null) {
    const band = screening.band ? BAND_LABEL[screening.band].toLowerCase() : 'scored'
    logEvent(store, {
      applicationId: app.id,
      actor,
      kind: 'screening',
      message: `CV screening: ${screening.score}/100, ${band}. ${screening.reason}`,
    })
    emitEvent(store, 'resume.processed', { applicationId: app.id, detail: `${screening.score}/100` })
    return
  }

  logEvent(store, {
    applicationId: app.id,
    actor,
    kind: 'screening',
    message: `CV screening did not run. ${screening.reason}`,
  })
}

/**
 * Creates an application from a submitted form. Used by the talent site's own
 * apply page and by the public API that the main Rhevix website calls, so both
 * entry points run the same pipeline: screening, confirmation email, Stage 1.
 */
export async function submitApplication(jobId: string, formData: FormData, source = 'Careers site'): Promise<ApplyResult> {
  const store = await readStore()
  const job = jobById(store, jobId)
  if (!job || job.status !== 'published') return { ok: false, error: 'job' }

  const text = (key: string) => {
    const value = formData.get(key)
    return typeof value === 'string' ? value : ''
  }
  const parsed = applySchema.safeParse(Object.fromEntries(Object.keys(applySchema.shape).map((key) => [key, text(key)])))
  if (!parsed.success) return { ok: false, error: 'details' }

  const file = formData.get('resume')
  // Node 18 has no global File, so check the shape instead of the constructor.
  if (!file || typeof file === 'string' || file.size === 0) return { ok: false, error: 'resume' }
  if (file.size > MAX_RESUME_BYTES) return { ok: false, error: 'size' }
  if (!RESUME_PATTERN.test(file.name)) return { ok: false, error: 'type' }
  const head = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  if (!matchesResumeSignature(head, file.name)) return { ok: false, error: 'type' }

  const email = parsed.data.email.toLowerCase()
  const duplicate = store.applications.find(
    (a) => a.email.toLowerCase() === email && a.jobId === jobId && a.status !== 'rejected',
  )
  if (duplicate) return { ok: false, error: 'duplicate', email }

  const resumeFile = await saveUpload(file)
  const app: Application = {
    id: newId('app'),
    jobId,
    name: parsed.data.name,
    email,
    phone: parsed.data.phone,
    location: parsed.data.location,
    linkedin: parsed.data.linkedin,
    notice: parsed.data.notice,
    note: parsed.data.note,
    resumeFile,
    resumeName: file.name,
    stage: 1,
    status: 'active',
    createdAt: new Date().toISOString(),
    profile: Object.fromEntries(PROFILE_KEYS.map((key) => [key, parsed.data[key]]).filter(([, value]) => value)),
  }
  store.applications.unshift(app)

  logEvent(store, {
    applicationId: app.id,
    actor: app.name,
    kind: 'apply',
    message: `Application received for ${job.title} via ${source}. Resume uploaded.`,
  })
  emitEvent(store, 'application.created', { applicationId: app.id, detail: job.title })

  // First-round screening. It never blocks the application: a missing key, an
  // unreadable file or a slow model only writes a fallback note for HR.
  app.screening = await screenResume({ app, job })
  recordScreening(store, app, 'Screening')
  await queueEmail(store, applicationReceived(app, job))
  await openStageInterview(store, app, job, 1, { actor: 'System' })

  await writeStore(store)
  return { ok: true, application: app, job }
}
