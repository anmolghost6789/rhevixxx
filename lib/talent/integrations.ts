// Google Workspace credentials for the recruitment mailbox.
//
// Production reads them from environment variables. For local setup the
// credentials page writes them to .data/integrations.json, so the mailbox can
// be connected once and tested without editing files. Environment variables
// always win.

import { promises as fs } from 'node:fs'
import { readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const DATA_DIR =
  process.env.DATA_DIR ||
  (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY
    ? path.join(os.tmpdir(), 'rhevix-data')
    : path.join(process.cwd(), '.data'))
const FILE = path.join(DATA_DIR, 'integrations.json')

export type GoogleIntegration = {
  clientId?: string
  clientSecret?: string
  refreshToken?: string
  email?: string
  redirectUri?: string
  connectedAt?: string
  connectedBy?: string
}

let cached: { data: GoogleIntegration; at: number } | null = null

/** Sync read used by the email and calendar adapters. Cached for 5 seconds. */
export function readIntegrationSync(): GoogleIntegration {
  if (cached && Date.now() - cached.at < 5_000) return cached.data
  try {
    const data = JSON.parse(readFileSync(FILE, 'utf8')) as GoogleIntegration
    cached = { data, at: Date.now() }
    return data
  } catch {
    cached = { data: {}, at: Date.now() }
    return {}
  }
}

export async function readIntegration(): Promise<GoogleIntegration> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8')) as GoogleIntegration
  } catch {
    return {}
  }
}

export async function saveIntegration(patch: Partial<GoogleIntegration>): Promise<GoogleIntegration> {
  const current = await readIntegration()
  const next = { ...current, ...patch }
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(FILE, JSON.stringify(next, null, 2))
  cached = { data: next, at: Date.now() }
  return next
}

export async function clearGoogleToken(): Promise<GoogleIntegration> {
  const current = await readIntegration()
  const next: GoogleIntegration = { ...current }
  delete next.refreshToken
  delete next.email
  delete next.connectedAt
  delete next.connectedBy
  await fs.mkdir(DATA_DIR, { recursive: true })
  await fs.writeFile(FILE, JSON.stringify(next, null, 2))
  cached = { data: next, at: Date.now() }
  return next
}

/** Environment first, then the value saved in the app. */
export function googleCredentials() {
  const stored = readIntegrationSync()
  return {
    clientId: process.env.GOOGLE_CLIENT_ID || stored.clientId || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || stored.clientSecret || '',
    refreshToken: process.env.GOOGLE_REFRESH_TOKEN || stored.refreshToken || '',
    mailbox: process.env.GOOGLE_EMAIL || stored.email || 'careers@rhevix.com',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || stored.redirectUri || '',
    source: {
      clientId: process.env.GOOGLE_CLIENT_ID ? ('env' as const) : stored.clientId ? ('file' as const) : ('none' as const),
      clientSecret: process.env.GOOGLE_CLIENT_SECRET
        ? ('env' as const)
        : stored.clientSecret
          ? ('file' as const)
          : ('none' as const),
      refreshToken: process.env.GOOGLE_REFRESH_TOKEN
        ? ('env' as const)
        : stored.refreshToken
          ? ('file' as const)
          : ('none' as const),
    },
  }
}
