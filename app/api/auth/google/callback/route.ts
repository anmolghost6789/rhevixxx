import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'

import { getStaffSession } from '@/lib/talent/auth'
import { exchangeCode, googleRedirectUri, mailboxForToken } from '@/lib/talent/google'
import { saveIntegration } from '@/lib/talent/integrations'

export const dynamic = 'force-dynamic'

function verifyState(raw: string | null) {
  if (!raw) return null
  const [payload, signature] = raw.split('.')
  if (!payload || !signature) return null
  const secret = process.env.SESSION_SECRET || 'rhevix-demo-session-secret'
  const expected = createHmac('sha256', secret).update(payload).digest('base64url')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { at?: number }
    if (!data.at || Date.now() - data.at > 30 * 60_000) return null
    return data
  } catch {
    return null
  }
}

function origin(request: Request) {
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto')
  if (forwardedHost) return `${forwardedProto || 'https'}://${forwardedHost}`
  return new URL(request.url).origin
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const base = origin(request)
  const session = await getStaffSession()
  if (!session || session.role !== 'hr') {
    return NextResponse.redirect(new URL('/talent/login', base))
  }

  const settings = (notice: string, extra = '') =>
    NextResponse.redirect(
      new URL(`/talent/secret?notice=${encodeURIComponent(notice)}${extra ? `&detail=${encodeURIComponent(extra)}` : ''}`, base),
    )

  if (url.searchParams.get('error')) {
    return settings('connect-failed', url.searchParams.get('error') || 'Google said no.')
  }

  const state = verifyState(url.searchParams.get('state'))
  if (!state) return settings('connect-failed', 'The sign-in link expired. Try again.')

  const code = url.searchParams.get('code')
  if (!code) return settings('connect-failed', 'Google did not return a code.')

  const redirectUri = googleRedirectUri(origin(request))
  const result = await exchangeCode(code, redirectUri)
  if (!result.ok) return settings('connect-failed', result.error)

  if (!result.refreshToken) {
    return settings(
      'no-refresh-token',
      'Google returned no refresh token. Remove Rhevix Talent from your Google account permissions, then connect again.',
    )
  }

  const mailbox = (await mailboxForToken(result.accessToken)) || ''

  try {
    await saveIntegration({
      refreshToken: result.refreshToken,
      email: mailbox || undefined,
      redirectUri,
      connectedAt: new Date().toISOString(),
      connectedBy: session.email,
    })
  } catch {
    return settings(
      'read-only',
      'The server cannot store the token. Add GOOGLE_REFRESH_TOKEN to the Vercel environment instead.',
    )
  }

  return settings('connected', mailbox)
}
