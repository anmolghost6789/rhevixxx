import { redirect } from 'next/navigation'

import { DashboardShell } from '@/components/talent/dashboard-shell'
import { getStaffSession } from '@/lib/talent/auth'

export default async function InterviewerLayout({ children }: { children: React.ReactNode }) {
  const session = await getStaffSession()
  if (!session || session.role !== 'interviewer') redirect('/talent/login')
  return (
    <DashboardShell role="interviewer" name={session.name} title="Interview console">
      {children}
    </DashboardShell>
  )
}
