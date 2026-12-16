import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

import { DEFAULT_SESSION_MAX_AGE, SESSION_COOKIE, type Session } from './session-types'
import { readStore } from './store'

const CANDIDATE_MAX_AGE = 60 * 60 * 24 * 30
let warnedSecret = false

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim()
  if (configured) return configured
  if (process.env.VERCEL_ENV === 'production' || process.env.REQUIRE_STRICT_SECRETS === 'true') {
    throw new Error('SESSION_SECRET environment variable must be set in production.')
  }
  if (!warnedSecret) {
    warnedSecret = true
    console.warn('[auth] SESSION_SECRET is not set; using demo fallback secret (local/preview only).')
  }
  return 'rhevix-demo-session-secret'
}

export function signValue(value: string) {
  return createHmac('sha256', getSessionSecret()).update(value).digest('base64url')
}

export function verifySignedValue<T>(raw: string | undefined | null): T | null {
  if (!raw) return null
  const dot = raw.indexOf('.')
  if (dot <= 0) return null
  const payload = raw.slice(0, dot)
  const signature = raw.slice(dot + 1)
  if (!payload || !signature || signature.includes('.')) return null
  const expected = signValue(payload)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T
  } catch {
    return null
  }
}

export function encodeSignedValue(data: unknown) {
  const payload = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url')
  return `${payload}.${signValue(payload)}`
}

export function encodeSession(session: Session) {
  return encodeSignedValue({
    ...session,
    exp: session.exp ?? Date.now() + DEFAULT_SESSION_MAX_AGE * 1000,
  })
}

function decodeSession(raw: string | undefined): Session | null {
  const session = verifySignedValue<Session>(raw)
  if (!session || !session.userId) return null
  if (typeof session.exp === 'number' && session.exp < Date.now()) return null
  return session
}

export async function setSessionCookie(session: Session) {
  ;(await cookies()).set(SESSION_COOKIE, encodeSession(session), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DEFAULT_SESSION_MAX_AGE,
  })
}

export async function clearSessionCookie() {
  ;(await cookies()).delete(SESSION_COOKIE)
}

export async function getStaffSession(): Promise<Session | null> {
  const raw = (await cookies()).get(SESSION_COOKIE)?.value
  if (!raw) return null
  let session: Session | null
  try {
    session = decodeSession(raw)
  } catch {
    return null
  }
  if (!session) return null
  const store = await readStore()
  const user = store.users.find((u) => u.id === session.userId)
  if (!user) return null
  if ((session.ver ?? 0) !== (user.sessionVersion ?? 0)) return null
  return {
    userId: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    ver: user.sessionVersion ?? 0,
  }
}

export const CANDIDATE_COOKIE = 'rhevix_candidate'

type CandidateTokenPayload = { email: string; exp: number }

export async function setCandidateCookie(email: string) {
  const normalized = email.trim().toLowerCase()
  const token = encodeSignedValue({
    email: normalized,
    exp: Date.now() + CANDIDATE_MAX_AGE * 1000,
  } satisfies CandidateTokenPayload)
  ;(await cookies()).set(CANDIDATE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: CANDIDATE_MAX_AGE,
  })
}

export async function getCandidateEmail(): Promise<string | null> {
  const raw = (await cookies()).get(CANDIDATE_COOKIE)?.value
  if (!raw) return null
  try {
    const payload = verifySignedValue<CandidateTokenPayload>(raw)
    if (!payload?.email || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null
    }
    return payload.email.toLowerCase()
  } catch {
    return null
  }
}

export async function clearCandidateCookie() {
  ;(await cookies()).delete(CANDIDATE_COOKIE)
}
