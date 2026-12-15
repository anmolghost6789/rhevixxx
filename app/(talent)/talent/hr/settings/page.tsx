import { ShieldCheck } from 'lucide-react'

import { getStaffSession } from '@/lib/talent/auth'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const session = await getStaffSession()

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-brand">Settings</p>
        <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.03em] text-navy-800">Email and calendar</h2>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
          One Google Workspace mailbox sends every email and books every interview. The app keeps a refresh token, so it
          works without anyone signed in.
        </p>
      </div>

      <section className="rounded-card border border-line bg-white p-5 shadow-card">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <ShieldCheck size={17} aria-hidden />
          </span>
          <div>
            <h3 className="text-[14px] font-semibold text-navy-800">Keys are set on the server</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              Google, email and CV screening keys do not appear in this dashboard. The administrator who set up the app
              holds them.
            </p>
            <p className="mt-3 text-[12.5px] leading-relaxed text-muted">
              Signed in as {session?.name}. Emails send from the recruitment mailbox once it is connected, and they wait in
              the outbox until then.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
