import { NextResponse } from 'next/server'

import { getCandidateEmail, getStaffSession } from '@/lib/talent/auth'
import { applicationById, readStore, readUpload } from '@/lib/talent/store'

const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  rtf: 'application/rtf',
}

/** Private resume download. HR, the assigned interviewer, or the verified candidate. */
export async function GET(_request: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const store = await readStore()
  const app = applicationById(store, params.id)
  if (!app || !app.resumeFile) return new NextResponse('Not found', { status: 404 })

  const session = await getStaffSession()
  const candidate = await getCandidateEmail()
  const assigned = store.interviews.some(
    (i) => i.applicationId === app.id && session?.role === 'interviewer' && i.interviewerId === session.userId,
  )
  const allowed =
    session?.role === 'hr' || assigned || candidate?.toLowerCase() === app.email.toLowerCase()
  if (!allowed) return new NextResponse('Forbidden', { status: 403 })

  const file = await readUpload(app.resumeFile)
  if (!file) return new NextResponse('File missing', { status: 404 })

  const ext = app.resumeName.split('.').pop()?.toLowerCase() ?? 'pdf'
  const disposition = ext === 'pdf' ? 'inline' : 'attachment'
  const safeName = app.resumeName.replace(/[\r\n"]/g, '_')
  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': TYPES[ext] ?? 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename="${encodeURIComponent(safeName)}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
