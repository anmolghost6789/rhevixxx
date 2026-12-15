import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

import { DEFAULT_SESSION_MAX_AGE, SESSION_COOKIE, type Session } from './session-types'
import { readStore } from './store'

const SECRET = process.env.SESSION_SECRET || 'rhevix-demo-session-secret'

function sign(value: string) {
  return createHmac('sha256', SECRET).update(value).digest('base64url')
}

export function encodeSession(session: Session) {
  const payload = Buffer.from(JSON.stringify(session)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

function decodeSession(raw: string | undefined): Session | null {
  if (!raw) return null
  const [payload, signature] = raw.split('.')
  if (!payload || !signature) return null
  const expected = sign(payload)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session
  } catch {
    return null
  }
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
  const session = decodeSession(raw)
  if (!session) return null
  const store = await readStore()
  const user = store.users.find((u) => u.id === session.userId)
  if (!user) return null
  return { userId: user.id, name: user.name, email: user.email, role: user.role }
}

export const CANDIDATE_COOKIE = 'rhevix_candidate'

export async function setCandidateCookie(email: string) {
  ;(await cookies()).set(CANDIDATE_COOKIE, email.toLowerCase(), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export async function getCandidateEmail(): Promise<string | null> {
  return (await cookies()).get(CANDIDATE_COOKIE)?.value ?? null
}

export async function clearCandidateCookie() {
  ;(await cookies()).delete(CANDIDATE_COOKIE)
}
