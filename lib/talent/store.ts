import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

import type { Store, TimelineEvent, User } from './types'

// Local demo persistence. In production these functions are the seam to swap
// for Supabase (see supabase/migrations/0001_init.sql). The shape of Store
// matches the tables one-to-one.
// Serverless hosts (Vercel, AWS Lambda, Netlify) mount process.cwd() read-only,
// so default to the writable temp directory when DATA_DIR is not set.
const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
    ? path.join(os.tmpdir(), 'rhevix-data')
    : path.join(process.cwd(), '.data'))
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads')
const STORE_FILE = path.join(DATA_DIR, 'store.json')

// In-memory copy, reused while the file is unchanged. Next.js bundles route
// handlers and pages separately, so each bundle has its own copy of this
// module: checking the file's modified time keeps them all in step.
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
  const safe = file.name.replace(/[^a-z0-9._-]/gi, '_').slice(-80)
  const name = `${Date.now()}-${safe}`
  await fs.mkdir(UPLOAD_DIR, { recursive: true })
  const bytes = Buffer.from(await file.arrayBuffer())
  await fs.writeFile(path.join(UPLOAD_DIR, name), bytes)
  return name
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

/** Demo password for all seeded staff accounts. */
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'rhevix-demo'

/**
 * First run: staff accounts only. No sample jobs, applicants or interviews:
 * HR posts real roles from /talent/hr/jobs. Change these accounts (or their
 * passwords via "Forgot password?") before launch.
 */
function seedStore(): Store {
  const users: User[] = [
    { id: 'u-asha', name: 'Asha Kulkarni', email: 'hr@rhevix.com', role: 'hr', title: 'Talent Lead' },
    { id: 'u-maya', name: 'Maya Johnson', email: 'maya@rhevix.com', role: 'interviewer', title: 'Principal AI Engineer' },
    { id: 'u-ravi', name: 'Ravi Menon', email: 'ravi@rhevix.com', role: 'interviewer', title: 'Staff Backend Engineer' },
    { id: 'u-lea', name: 'Lea Fontaine', email: 'lea@rhevix.com', role: 'interviewer', title: 'Consulting Lead' },
  ]

  return { users, jobs: [], applications: [], interviews: [], events: [], emails: [] }
}
