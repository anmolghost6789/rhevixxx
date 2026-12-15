// Google Workspace adapter: one recruitment mailbox sends email through the
// Gmail API and books interviews in Google Calendar with Google Meet links.
// It uses a long-lived OAuth refresh token from the `careers@` mailbox, so no
// user has to sign in for the system to send mail or create events.

import { googleCredentials } from './integrations'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const TIME_ZONE = process.env.GOOGLE_TIME_ZONE || 'Asia/Kolkata'

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
]

export function googleConfigured() {
  const { clientId, clientSecret, refreshToken } = googleCredentials()
  return Boolean(clientId && clientSecret && refreshToken)
}

export function recruitmentEmail() {
  return googleCredentials().mailbox
}

let cachedToken: { value: string; expiresAt: number } | null = null

async function accessToken(): Promise<string | null> {
  const credentials = googleCredentials()
  if (!googleConfigured()) return null
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) return cachedToken.value

  try {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
        grant_type: 'refresh_token',
      }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { access_token?: string; expires_in?: number }
    if (!data.access_token) return null
    cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000 }
    return cachedToken.value
  } catch {
    return null
  }
}

function base64url(value: string) {
  return Buffer.from(value, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function encodeHeader(value: string) {
  return `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`
}

/** Sends one HTML email from the recruitment mailbox. Returns false on failure. */
export async function sendViaGmail(input: { to: string; subject: string; html: string }): Promise<boolean> {
  const token = await accessToken()
  if (!token) return false

  const message = [
    `From: Rhevix Talent <${recruitmentEmail()}>`,
    `To: ${input.to}`,
    `Subject: ${encodeHeader(input.subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(input.html, 'utf8').toString('base64'),
  ].join('\r\n')

  try {
    const res = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/${encodeURIComponent(recruitmentEmail())}/messages/send`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: base64url(message) }),
      },
    )
    return res.ok
  } catch {
    return false
  }
}

/**
 * Creates the interview in Google Calendar, invites both people with
 * `sendUpdates=all` and attaches a Google Meet link. Returns the event id.
 */
export async function createInterviewEvent(input: {
  summary: string
  description: string
  start: string
  minutes?: number
  attendees: string[]
}): Promise<string | null> {
  const token = await accessToken()
  if (!token) return null

  const start = new Date(input.start)
  const end = new Date(start.getTime() + (input.minutes ?? 45) * 60_000)

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(recruitmentEmail())}/events` +
        '?sendUpdates=all&conferenceDataVersion=1',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: input.summary,
          description: input.description,
          start: { dateTime: start.toISOString(), timeZone: TIME_ZONE },
          end: { dateTime: end.toISOString(), timeZone: TIME_ZONE },
          attendees: input.attendees.map((email) => ({ email })),
          conferenceData: {
            createRequest: {
              requestId: `rhevix-${start.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
              conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
          },
          reminders: { useDefault: false, overrides: [{ method: 'email', minutes: 24 * 60 }] },
        }),
      },
    )
    if (!res.ok) return null
    const data = (await res.json()) as { id?: string }
    return data.id ?? null
  } catch {
    return null
  }
}

/** The callback URL that must be registered on the Google OAuth client. */
export function googleRedirectUri(origin?: string) {
  return googleCredentials().redirectUri || (origin ? `${origin}/api/auth/google/callback` : '')
}

/** Consent URL for the recruitment mailbox. `access_type=offline` gives us a refresh token. */
export function googleAuthUrl(origin: string, state: string) {
  const { clientId } = googleCredentials()
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('redirect_uri', googleRedirectUri(origin))
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', GOOGLE_SCOPES.join(' '))
  url.searchParams.set('access_type', 'offline')
  url.searchParams.set('prompt', 'consent')
  url.searchParams.set('include_granted_scopes', 'true')
  url.searchParams.set('state', state)
  return url.toString()
}

/** Exchanges the consent code for tokens. Called once by the callback route. */
export async function exchangeCode(code: string, redirectUri: string) {
  const { clientId, clientSecret } = googleCredentials()
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) return { ok: false as const, error: `Token exchange failed (${res.status}).` }
  const data = (await res.json()) as {
    access_token?: string
    refresh_token?: string
    error?: string
    error_description?: string
  }
  if (!data.access_token) return { ok: false as const, error: data.error_description || 'No access token returned.' }
  return { ok: true as const, accessToken: data.access_token, refreshToken: data.refresh_token }
}

/** The mailbox address behind an access token, used to label the connection. */
export async function mailboxForToken(token: string): Promise<string | null> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { email?: string }
    return data.email ?? null
  } catch {
    return null
  }
}

/**
 * Removes times that clash with the interviewer's Google Calendar. Without
 * Google credentials it returns every slot, so scheduling still works.
 */
export async function filterFreeSlots(email: string, slots: string[], minutes = 45): Promise<string[]> {
  const token = await accessToken()
  if (!token) return slots

  const free: string[] = []
  for (const slot of slots) {
    const start = new Date(slot)
    const end = new Date(start.getTime() + minutes * 60_000)
    try {
      const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timeMin: start.toISOString(),
          timeMax: end.toISOString(),
          timeZone: TIME_ZONE,
          items: [{ id: email }],
        }),
      })
      if (!res.ok) {
        free.push(slot)
        continue
      }
      const data = (await res.json()) as { calendars?: Record<string, { busy?: unknown[] }> }
      const busy = data.calendars?.[email]?.busy ?? []
      if (busy.length === 0) free.push(slot)
    } catch {
      free.push(slot)
    }
  }
  return free
}
