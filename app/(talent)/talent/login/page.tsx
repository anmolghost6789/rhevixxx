import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { signIn } from '@/lib/talent/actions'
import { Logo } from '@/components/talent/logo'
import { SubmitButton } from '@/components/talent/submit-button'
import { Input } from '@/components/talent/ui/input'
import { Label } from '@/components/talent/ui/label'
import { getStaffSession } from '@/lib/talent/auth'

export const dynamic = 'force-dynamic'

export default async function LoginPage(props: { searchParams: Promise<{ error?: string; reset?: string }> }) {
  const searchParams = await props.searchParams
  const session = await getStaffSession()
  if (session) redirect(session.role === 'hr' ? '/talent/hr' : '/talent/interviewer')

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex">
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(60%_60%_at_20%_10%,rgba(0,96,240,0.35),transparent_65%),radial-gradient(50%_50%_at_90%_80%,rgba(106,32,240,0.28),transparent_70%)]" />
        <div className="relative">
          <Logo dark />
        </div>
        <div className="relative max-w-md">
          <p className="text-[11.5px] font-medium uppercase tracking-[0.12em] text-white/40">Rhevix Talent</p>
          <h1 className="mt-4 text-[34px] leading-tight font-semibold tracking-[-0.035em]">
            Hiring that runs itself, with a human where it matters.
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-white/60">
            Post roles, review applicants, schedule every interview with the right interviewer, and collect structured feedback, with a complete audit trail.
          </p>
        </div>
        <p className="relative text-[11.5px] text-white/35">Rhevix hiring · staff only</p>
      </div>

      <div className="flex flex-col justify-center bg-white px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/careers" className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-brand">
            <ArrowLeft size={13} aria-hidden /> Careers
          </Link>
          <h2 className="mt-6 text-[26px] font-semibold tracking-[-0.03em] text-navy-800">Staff sign in</h2>
          <p className="mt-1.5 text-[13px] text-muted">HR and interviewers use the same door. Your role decides the dashboard.</p>

          {searchParams.reset === '1' && (
            <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-800">
              Password saved. Sign in with the new password.
            </p>
          )}

          {searchParams.error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
              Email or password is not correct.
            </p>
          )}

          <form action={signIn} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Work email</Label>
              <Input id="email" name="email" type="email" required placeholder="you@rhevix.com" />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="password">Password</Label>
                <Link href="/talent/forgot-password" className="text-[11.5px] font-medium text-brand hover:underline">
                  Forgot password?
                </Link>
              </div>
              <Input id="password" name="password" type="password" required placeholder="••••••••" />
            </div>
            <SubmitButton className="w-full rounded-lg bg-brand hover:bg-brand-dark">Sign in</SubmitButton>
          </form>

        </div>
      </div>
    </div>
  )
}
