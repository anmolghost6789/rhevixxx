import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'

import { encodeSignedValue, getStaffSession } from '@/lib/talent/auth'
import { googleAuthUrl } from '@/lib/talent/google'
import { readIntegrationSync } from '@/lib/talent/integrations'

export const dynamic = 'force-dynamic'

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

  const state = encodeSignedValue({
    by: session.userId,
    at: Date.now(),
    nonce: randomBytes(16).toString('base64url'),
  })

  return NextResponse.redirect(googleAuthUrl(base, state))
}

/** Public origin, preferring the configured site URL in production. */
function requestOrigin(request: Request) {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL)?.trim().replace(/\/$/, '')
  if (configured && process.env.VERCEL_ENV === 'production') return configured
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto')
  if (forwardedHost) return `${forwardedProto || 'https'}://${forwardedHost}`
  return configured || new URL(request.url).origin
}
