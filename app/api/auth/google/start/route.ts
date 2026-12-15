import { createHmac } from 'node:crypto'
import { NextResponse } from 'next/server'

import { getStaffSession } from '@/lib/talent/auth'
import { googleAuthUrl } from '@/lib/talent/google'
import { readIntegrationSync } from '@/lib/talent/integrations'

export const dynamic = 'force-dynamic'

function signState(value: string) {
  const secret = process.env.SESSION_SECRET || 'rhevix-demo-session-secret'
  return createHmac('sha256', secret).update(value).digest('base64url')
}

export async function GET(request: Request) {
  const base = requestOrigin(request)
  const session = await getStaffSession()
  if (!session || session.role !== 'hr') {
    return NextResponse.redirect(new URL('/talent/login', base))
  }

  const stored = readIntegrationSync()
  if (!(process.env.GOOGLE_CLIENT_ID || stored.clientId) || !(process.env.GOOGLE_CLIENT_SECRET || stored.clientSecret)) {
    return NextResponse.redirect(new URL('/talent/secret?notice=missing-credentials', base))
  }

  const state = Buffer.from(
    JSON.stringify({ by: session.userId, at: Date.now(), nonce: Math.random().toString(36).slice(2) }),
  ).toString('base64url')

  const url = googleAuthUrl(requestOrigin(request), `${state}.${signState(state)}`)
  return NextResponse.redirect(url)
}

/** Public origin, from the proxy headers on Vercel or the request URL locally. */
function requestOrigin(request: Request) {
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto')
  if (forwardedHost) return `${forwardedProto || 'https'}://${forwardedHost}`
  return new URL(request.url).origin
}
