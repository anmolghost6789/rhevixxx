import Link from 'next/link'
import { Mail } from 'lucide-react'

import { emailConfigured } from '@/lib/talent/email'
import { requestPasswordReset } from '@/lib/talent/actions'
import { AuthShell } from '@/components/talent/auth-shell'
import { SubmitButton } from '@/components/talent/submit-button'
import { Input } from '@/components/talent/ui/input'
import { Label } from '@/components/talent/ui/label'

export const dynamic = 'force-dynamic'

export default async function ForgotPasswordPage(props: { searchParams: Promise<{ sent?: string; error?: string; link?: string }> }) {
  const searchParams = await props.searchParams
  const sent = searchParams.sent === '1'
  const rawLink = searchParams.link
  const safeLink =
    rawLink &&
    !emailConfigured() &&
    process.env.VERCEL_ENV !== 'production' &&
    (rawLink.startsWith('/talent/reset-password?') || rawLink.includes('/talent/reset-password?'))
      ? (() => {
          try {
            const parsed = new URL(rawLink, 'http://localhost:3000')
            return parsed.pathname === '/talent/reset-password' ? `${parsed.pathname}${parsed.search}` : undefined
          } catch {
            return undefined
          }
        })()
      : undefined
  const demoLink = safeLink

  return (
    <AuthShell>
      <h2 className="mt-6 text-[26px] font-semibold tracking-[-0.03em] text-navy-800">Reset your password</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
        Enter your work email. We send a link that works once and expires in 30 minutes.
      </p>

      {sent && (
        <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-[12.5px] leading-relaxed text-emerald-800">
          If that email belongs to a staff account, the reset link is on its way. Check the inbox and the spam folder.
        </div>
      )}

      {demoLink && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3">
          <p className="text-[12px] font-medium text-amber-900">Email is not connected yet</p>
          <p className="mt-1 text-[12px] leading-relaxed text-amber-900/80">
            The reset email went to the outbox. Use this link to finish the test:
          </p>
          <Link href={demoLink} className="mt-2 block break-all text-[11.5px] font-medium text-brand hover:underline">
            {demoLink}
          </Link>
        </div>
      )}

      {searchParams.error === 'email' && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
          Enter a valid work email.
        </p>
      )}

      <form action={requestPasswordReset} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" name="email" type="email" required placeholder="you@rhevix.com" autoFocus />
        </div>
        <SubmitButton className="w-full rounded-lg bg-brand hover:bg-brand-dark" pendingLabel="Sending link…">
          <Mail size={14} aria-hidden /> Send reset link
        </SubmitButton>
      </form>

      <p className="mt-5 text-[12px] leading-relaxed text-muted">
        Remembered it?{' '}
        <Link href="/talent/login" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}
