import { redirect } from 'next/navigation'

import { DashboardShell } from '@/components/talent/dashboard-shell'
import { getStaffSession } from '@/lib/talent/auth'

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  const session = await getStaffSession()
  if (!session || session.role !== 'hr') redirect('/talent/login')
  return (
    <DashboardShell role="hr" name={session.name} title="Talent operations">
      {children}
    </DashboardShell>
  )
}
