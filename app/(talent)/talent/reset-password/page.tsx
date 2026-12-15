import Link from 'next/link'

import { resetPassword } from '@/lib/talent/actions'
import { AuthShell } from '@/components/talent/auth-shell'
import { SubmitButton } from '@/components/talent/submit-button'
import { Input } from '@/components/talent/ui/input'
import { Label } from '@/components/talent/ui/label'

export const dynamic = 'force-dynamic'

const ERROR_TEXT: Record<string, string> = {
  short: 'Use at least 8 characters.',
  mismatch: 'The two passwords do not match.',
  invalid: 'This link is not valid. Request a new one.',
  expired: 'This link has expired. Request a new one.',
}

export default async function ResetPasswordPage(props: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const searchParams = await props.searchParams
  const token = searchParams.token || ''
  const error = searchParams.error ? ERROR_TEXT[searchParams.error] : null

  return (
    <AuthShell>
      <h2 className="mt-6 text-[26px] font-semibold tracking-[-0.03em] text-navy-800">Choose a new password</h2>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
        The link works once. After you save, sign in with the new password.
      </p>

      {error && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">{error}</p>
      )}

      {token ? (
        <form action={resetPassword} className="mt-6 space-y-4">
          <input type="hidden" name="token" value={token} />
          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="At least 8 characters"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              name="confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Repeat the password"
            />
          </div>
          <SubmitButton className="w-full rounded-lg bg-brand hover:bg-brand-dark" pendingLabel="Saving…">
            Save new password
          </SubmitButton>
        </form>
      ) : (
        <div className="mt-6 rounded-lg border border-line bg-surface px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
          This page needs a reset link.{' '}
          <Link href="/talent/forgot-password" className="font-medium text-brand hover:underline">
            Request one
          </Link>
          .
        </div>
      )}

      <p className="mt-5 text-[12px] leading-relaxed text-muted">
        <Link href="/talent/login" className="font-medium text-brand hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  )
}
