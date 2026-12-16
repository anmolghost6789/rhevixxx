import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { nowMs } from '@/lib/talent/utils'
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarPlus,
  CheckCircle2,
  Mail,
  Plug,
  ShieldCheck,
  Unplug,
} from 'lucide-react'

import {
  disconnectGoogle,
  saveGoogleCredentials,
  sendTestEmail,
  signIn,
  testCalendarEvent,
} from '@/lib/talent/actions'
import { Logo } from '@/components/talent/logo'
import { SubmitButton } from '@/components/talent/submit-button'
import { getStaffSession } from '@/lib/talent/auth'
import { GOOGLE_SCOPES, googleConfigured, googleRedirectUri, recruitmentEmail } from '@/lib/talent/google'
import { readIntegrationSync } from '@/lib/talent/integrations'
import { screeningConfigured } from '@/lib/talent/screening'
import { DEMO_PASSWORD } from '@/lib/talent/store'

// Credentials and demo logins live here and nowhere else. No screen links to this page.
// The page is off unless HIDE_SECRET_PAGE is set to false.
export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Server credentials',
  robots: { index: false, follow: false },
}

const DEMO = [
  { email: 'hr@rhevix.com', name: 'Asha Kulkarni', role: 'HR dashboard' },
  { email: 'maya@rhevix.com', name: 'Maya Johnson', role: 'Interviewer · AI Labs' },
  { email: 'ravi@rhevix.com', name: 'Ravi Menon', role: 'Interviewer · Engineering' },
  { email: 'lea@rhevix.com', name: 'Lea Fontaine', role: 'Interviewer · Consulting' },
]

type Params = { [key: string]: string | string[] | undefined }

function noticeText(notice?: string, detail?: string) {
  switch (notice) {
    case 'connected':
      return { tone: 'ok' as const, text: `Mailbox connected${detail ? ` as ${detail}` : ''}. Send a test email to confirm delivery.` }
    case 'credentials-saved':
      return { tone: 'ok' as const, text: 'Client ID and secret saved. Now connect the Google account.' }
    case 'disconnected':
      return { tone: 'ok' as const, text: 'The saved refresh token was removed. The app will use the outbox until you connect again.' }
    case 'missing-credentials':
      return { tone: 'warn' as const, text: 'Add the OAuth client ID and secret before you connect.' }
    case 'connect-failed':
      return { tone: 'warn' as const, text: `Connection failed. ${detail || ''}`.trim() }
    case 'no-refresh-token':
      return { tone: 'warn' as const, text: detail || 'Google returned no refresh token. Revoke the app access in your Google account and try again.' }
    case 'email-sent':
      return { tone: 'ok' as const, text: 'Test email accepted by Gmail. Check the inbox.' }
    case 'email-failed':
      return { tone: 'warn' as const, text: 'Gmail refused the test email. Check the client, the token and the mailbox.' }
    case 'event-created':
      return { tone: 'ok' as const, text: `Calendar event created${detail ? ` (event ${detail})` : ''}. Open Google Calendar to see it.` }
    case 'event-failed':
      return { tone: 'warn' as const, text: 'Calendar refused the event. Check the Calendar API and the token scopes.' }
    case 'not-configured':
      return { tone: 'warn' as const, text: 'Connect the mailbox first.' }
    case 'bad-address':
      return { tone: 'warn' as const, text: 'Enter a valid email address.' }
    case 'bad-time':
      return { tone: 'warn' as const, text: 'Enter a valid start time.' }
    case 'read-only':
      return {
        tone: 'warn' as const,
        text: detail || 'The server cannot write files. Use environment variables instead.',
      }
    default:
      return null
  }
}

function Source({ value }: { value?: string }) {
  if (!value) return <span className="text-amber-700">Missing</span>
  return (
    <>
      Set <span className="font-normal text-muted">({value})</span>
    </>
  )
}

export default async function SecretPage(props: { searchParams: Promise<Params> }) {
  const searchParams = await props.searchParams
  // Hidden by default. Set HIDE_SECRET_PAGE=false to show this page.
  if ((process.env.HIDE_SECRET_PAGE ?? 'true').trim().toLowerCase() !== 'false') notFound()

  const session = await getStaffSession()
  const isHr = session?.role === 'hr'
  const defaultEmail = session?.email || recruitmentEmail()

  const stored = readIntegrationSync()
  const connected = googleConfigured()
  const hasClient = Boolean(process.env.GOOGLE_CLIENT_ID || stored.clientId)
  const hasSecret = Boolean(process.env.GOOGLE_CLIENT_SECRET || stored.clientSecret)
  const tokenFromEnv = Boolean(process.env.GOOGLE_REFRESH_TOKEN)

  const h = await headers()
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000'
  const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  const origin = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL)?.replace(/\/$/, '') || `${proto}://${host}`
  const callbackUrl = googleRedirectUri(origin)

  const notice = noticeText(
    typeof searchParams.notice === 'string' ? searchParams.notice : undefined,
    typeof searchParams.detail === 'string' ? searchParams.detail : undefined,
  )

  const inOneHour = new Date(nowMs() + 60 * 60_000)
  const startValue = `${inOneHour.getFullYear()}-${String(inOneHour.getMonth() + 1).padStart(2, '0')}-${String(inOneHour.getDate()).padStart(2, '0')}T${String(inOneHour.getHours()).padStart(2, '0')}:${String(inOneHour.getMinutes()).padStart(2, '0')}`

  return (
    <div className="min-h-dvh bg-surface">
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <p className="font-mono text-[11.5px] text-muted">noindex · not linked</p>
        </div>

        <div>
          <h1 className="text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Server credentials</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
            This page holds every key, token and demo login the app uses. No other screen shows them. Keep the address
            private. It shows only when <code className="font-mono text-[12px] text-navy-800">HIDE_SECRET_PAGE</code> is
            set to <code className="font-mono text-[12px] text-navy-800">false</code>.
          </p>
        </div>

        {notice && (
          <div
            className={`flex items-start gap-2.5 rounded-card border px-4 py-3 text-[12.5px] leading-relaxed ${
              notice.tone === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {notice.tone === 'ok' ? (
              <CheckCircle2 size={15} className="mt-0.5 shrink-0" aria-hidden />
            ) : (
              <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
            )}
            <p>{notice.text}</p>
          </div>
        )}

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h2 className="text-[14px] font-semibold text-navy-800">Demo accounts</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Password <span className="font-mono text-[11.5px] font-medium text-navy-800">{DEMO_PASSWORD}</span>
          </p>
          <ul className="mt-4 space-y-2 border-t border-line pt-4">
            {DEMO.map((account) => (
              <li key={account.email} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-navy-800">{account.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    {account.email} · {account.role}
                  </p>
                </div>
                <form action={signIn}>
                  <input type="hidden" name="email" value={account.email} />
                  <input type="hidden" name="password" value={DEMO_PASSWORD} />
                  <button className="rounded-md border border-line bg-white px-2.5 py-1 text-[11.5px] font-medium text-brand transition hover:border-brand/40">
                    Sign in
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <p className="mt-4 border-t border-line pt-4 text-[12.5px] leading-relaxed text-muted">
            The database starts with no sample candidates. Submit a role application on <Link href="/careers" className="font-medium text-brand hover:underline">/careers</Link> to test the candidate portal.
          </p>
        </section>

        {!isHr && (
          <section className="rounded-card border border-line bg-white p-5 shadow-card">
            <h2 className="text-[14px] font-semibold text-navy-800">Keys need an HR session</h2>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Sign in as HR above to see and change the keys, the mailbox and the test buttons.
            </p>
          </section>
        )}

        {isHr && (
          <>
        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h2 className="text-[14px] font-semibold text-navy-800">Keys in this process</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            Values are never printed. Only the source is shown.
          </p>
          <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Google client ID</dt>
              <dd className="font-medium text-navy-800">
                <Source value={process.env.GOOGLE_CLIENT_ID ? 'server env' : stored.clientId ? 'saved file' : ''} />
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Google client secret</dt>
              <dd className="font-medium text-navy-800">
                <Source value={process.env.GOOGLE_CLIENT_SECRET ? 'server env' : stored.clientSecret ? 'saved file' : ''} />
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Google refresh token</dt>
              <dd className="font-medium text-navy-800">
                <Source value={tokenFromEnv ? 'server env' : stored.refreshToken ? 'saved file' : ''} />
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">CV screening key</dt>
              <dd className="font-medium text-navy-800">
                <Source value={screeningConfigured() ? 'server env' : ''} />
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Resend key</dt>
              <dd className="font-medium text-navy-800">
                <Source value={process.env.RESEND_API_KEY ? 'server env' : ''} />
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Session secret</dt>
              <dd className="font-medium text-navy-800">
                {process.env.SESSION_SECRET ? (
                  <Source value="server env" />
                ) : (
                  <span className="text-amber-700">Demo default</span>
                )}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-soft text-brand">
                <Plug size={17} aria-hidden />
              </span>
              <div>
                <h2 className="text-[14px] font-semibold text-navy-800">Google Workspace mailbox</h2>
                <p className="mt-0.5 text-[12.5px] text-muted">
                  {connected ? `Sending as ${recruitmentEmail()}` : 'Not connected. Emails stay in the outbox.'}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                connected ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden />
              {connected ? 'Connected' : 'Not connected'}
            </span>
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-line pt-4 text-[12.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Mailbox</dt>
              <dd className="font-medium text-navy-800">{stored.email || recruitmentEmail()}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <dt className="text-muted">Refresh token</dt>
              <dd className="font-medium text-navy-800">
                {tokenFromEnv ? (
                  <Source value="server env" />
                ) : stored.refreshToken ? (
                  <>
                    Saved{' '}
                    <span className="font-normal text-muted">
                      ({stored.connectedAt ? new Date(stored.connectedAt).toLocaleDateString('en-IN') : 'this device'})
                    </span>
                  </>
                ) : (
                  <span className="text-amber-700">Not yet</span>
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
            {hasClient && hasSecret ? (
              <Link
                href="/api/auth/google/start"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-brand-dark"
              >
                <ShieldCheck size={15} aria-hidden />{' '}
                {stored.refreshToken || tokenFromEnv ? 'Reconnect Google account' : `Connect ${recruitmentEmail()}`}
              </Link>
            ) : (
              <p className="text-[12.5px] text-muted">Add the OAuth client below, then connect.</p>
            )}
            {stored.refreshToken && !tokenFromEnv && (
              <form action={disconnectGoogle}>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-[12.5px] font-medium text-muted transition hover:border-red-200 hover:text-red-700"
                >
                  <Unplug size={14} aria-hidden /> Remove saved token
                </button>
              </form>
            )}
          </div>

          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            Consent asks for: send email, create calendar events, read free/busy, and read the mailbox address. Nothing else,
            and no access to other Google services.
          </p>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h2 className="text-[14px] font-semibold text-navy-800">OAuth client</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            In Google Cloud Console, enable the Gmail API and the Google Calendar API, then create an OAuth client of type
            &ldquo;Web application&rdquo;. Add this exact redirect URI:
          </p>
          <code className="mt-3 block overflow-x-auto rounded-lg border border-line bg-surface px-3 py-2.5 font-mono text-[12px] text-navy-800">
            {callbackUrl}
          </code>
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            Paste the client ID and secret below. They are stored on this server only. In production put them in Vercel as{' '}
            <code className="font-mono text-[11.5px] text-navy-800">GOOGLE_CLIENT_ID</code> and{' '}
            <code className="font-mono text-[11.5px] text-navy-800">GOOGLE_CLIENT_SECRET</code>.
          </p>

          <form action={saveGoogleCredentials} className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12px] font-medium text-navy-800">Client ID</span>
              <input
                name="clientId"
                required
                defaultValue={process.env.GOOGLE_CLIENT_ID ? '' : stored.clientId || ''}
                placeholder="1234567890-abc.apps.googleusercontent.com"
                className="mt-1 w-full rounded-lg border border-input bg-white px-3 py-2 font-mono text-[12px] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-medium text-navy-800">Client secret</span>
              <input
                name="clientSecret"
                type="password"
                required
                defaultValue={process.env.GOOGLE_CLIENT_SECRET ? '' : stored.clientSecret || ''}
                placeholder="GOCSPX-…"
                className="mt-1 w-full rounded-lg border border-input bg-white px-3 py-2 font-mono text-[12px] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
            <div className="sm:col-span-2">
              <SubmitButton pendingLabel="Saving…" size="sm">Save credentials</SubmitButton>
            </div>
          </form>
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h2 className="text-[14px] font-semibold text-navy-800">Test it</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            These buttons use the real Gmail and Calendar APIs with the saved token. Nothing is sent to a candidate.
          </p>

          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            <form action={sendTestEmail} className="rounded-lg border border-line bg-surface/60 p-4">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-navy-800">
                <Mail size={14} className="text-brand" aria-hidden /> Test email
              </p>
              <label className="mt-3 block">
                <span className="text-[11.5px] text-muted">Send to</span>
                <input
                  name="to"
                  type="email"
                  required
                  defaultValue={defaultEmail}
                  className="mt-1 w-full rounded-lg border border-input bg-white px-3 py-2 text-[12.5px] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                />
              </label>
              <div className="mt-3">
                <SubmitButton pendingLabel="Sending…" size="sm" disabled={!connected}>
                  Send test email
                </SubmitButton>
              </div>
            </form>

            <form action={testCalendarEvent} className="rounded-lg border border-line bg-surface/60 p-4">
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-navy-800">
                <CalendarPlus size={14} className="text-brand" aria-hidden /> Test calendar event
              </p>
              <div className="mt-3 grid gap-2.5">
                <label className="block">
                  <span className="text-[11.5px] text-muted">Attendee</span>
                  <input
                    name="to"
                    type="email"
                    defaultValue={defaultEmail}
                    className="mt-1 w-full rounded-lg border border-input bg-white px-3 py-2 text-[12.5px] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </label>
                <label className="block">
                  <span className="text-[11.5px] text-muted">Start (45 minute event)</span>
                  <input
                    name="start"
                    type="datetime-local"
                    defaultValue={startValue}
                    className="mt-1 w-full rounded-lg border border-input bg-white px-3 py-2 text-[12.5px] text-navy-800 outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </label>
              </div>
              <div className="mt-3">
                <SubmitButton pendingLabel="Creating…" size="sm" disabled={!connected}>
                  Create test event
                </SubmitButton>
              </div>
            </form>
          </div>

          {connected && !stored.refreshToken && tokenFromEnv && (
            <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
              The refresh token comes from server environment variables. To rotate it, connect here, copy the token from the
              response, and update Vercel.
            </p>
          )}
        </section>

        <section className="rounded-card border border-line bg-white p-5 shadow-card">
          <h2 className="text-[14px] font-semibold text-navy-800">Scopes requested</h2>
          <ul className="mt-3 space-y-1.5">
            {GOOGLE_SCOPES.map((scope) => (
              <li key={scope} className="flex items-start gap-2 font-mono text-[11.5px] leading-relaxed text-muted">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
                {scope.replace('https://www.googleapis.com/auth/', '')}
              </li>
            ))}
          </ul>
          <Link
            href="https://console.cloud.google.com/apis/credentials"
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1 text-[12.5px] font-medium text-brand hover:underline"
          >
            Open Google Cloud credentials <ArrowUpRight size={13} aria-hidden />
          </Link>
        </section>
          </>
        )}
      </div>
    </div>
  )
}
