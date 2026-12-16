import { randomUUID } from 'node:crypto'
import { Resend } from 'resend'

import { googleConfigured, sendViaGmail } from './google'

import type { Application, EmailRecord, InterviewRecord, Job, Store, User } from './types'
import { stageName } from './types'
import { formatDateTime, reference } from './utils'

// Links in emails point at this site. NEXT_PUBLIC_APP_URL can override it.
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
const FROM = process.env.EMAIL_FROM || 'Rhevix Talent <talent@rhevix.com>'

export function appLink(path = '') {
  return `${APP_URL}${path}`
}

type MailInput = {
  to: string
  subject: string
  body: string
  kind: string
  applicationId?: string
  ics?: { filename: string; content: string }
}

/**
 * Queues an email. With RESEND_API_KEY it sends through Resend; without it the
 * message stays in the outbox on the HR application page, so the automation is
 * visible before email is configured.
 */
export async function queueEmail(store: Store, mail: MailInput): Promise<EmailRecord> {
  const record: EmailRecord = {
    id: `em-${randomUUID().slice(0, 8)}`,
    to: mail.to,
    subject: mail.subject,
    body: mail.body,
    at: new Date().toISOString(),
    kind: mail.kind,
    applicationId: mail.applicationId,
    sent: false,
  }

  // 1. Google Workspace mailbox (Gmail API).
  if (googleConfigured()) {
    record.sent = await sendViaGmail({ to: mail.to, subject: mail.subject, html: bodyToHtml(mail.body) })
  }

  // 2. Resend, if it is configured and Gmail was not.
  if (!record.sent && process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY)
      const result = await resend.emails.send({
        from: FROM,
        to: [mail.to],
        subject: mail.subject,
        html: bodyToHtml(mail.body),
        attachments: mail.ics
          ? [{ filename: mail.ics.filename, content: Buffer.from(mail.ics.content).toString('base64') }]
          : undefined,
      })
      record.sent = !result.error
    } catch {
      record.sent = false
    }
  }

  store.emails.unshift(record)
  return record
}

function bodyToHtml(body: string) {
  return `<div style="font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#001030;max-width:560px">
${body
  .split('\n')
  .map((line) => (line.trim() ? `<p style="margin:0 0 12px">${escapeHtml(line)}</p>` : ''))
  .join('')}
<p style="margin:24px 0 0;font-size:12px;color:#5D6B85">Rhevix Talent · Engineering What's Next.</p>
</div>`
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function emailConfigured() {
  return Boolean(googleConfigured() || process.env.RESEND_API_KEY)
}

export function candidatePortalLink(email: string, link: string) {
  return {
    to: email,
    kind: 'portal_link',
    subject: 'Sign in to your Rhevix candidate portal',
    body: `Hi,

Someone requested access to view the Rhevix application status for ${email}.

Open your candidate portal here: ${link}

This link works once and expires in 30 minutes.

If this was not you, you can ignore this email.`,
  }
}

export function applicationReceived(app: Application, job: Job) {
  return {
    to: app.email,
    kind: 'application_received',
    applicationId: app.id,
    subject: `We received your application — ${job.title}`,
    body: `Hi ${app.name.split(' ')[0]},

Thank you for applying for ${job.title} at Rhevix. Your application is in.

Reference: ${reference(app.id)}
Current stage: ${stageName(1)} (Stage 1 of 4)

The team reviews every application. You do not need to do anything now. If you are shortlisted, our hiring team will schedule your interview and email you the date, time and meeting invite.

You can check your status any time at ${appLink('/careers/portal')}.`,
  }
}

/** Tells HR a stage is open and needs an interviewer and a time. */
export function scheduleNeeded(app: Application, job: Job, interview: InterviewRecord, interviewer?: User) {
  return {
    to: process.env.HR_EMAIL || 'hr@rhevix.com',
    kind: 'schedule_needed',
    applicationId: app.id,
    subject: `Schedule Stage ${interview.stage}: ${app.name} · ${job.title}`,
    body: `${app.name} is ready for Stage ${interview.stage} · ${stageName(interview.stage)} for ${job.title}.

Suggested interviewer: ${interviewer ? interviewer.name : 'not set for this stage'}

Choose the interviewer, date and time here: ${appLink(`/talent/hr/applications/${app.id}`)}

The candidate and the interviewer both get the invite as soon as you schedule it.`,
  }
}

/** Tells the interviewer HR booked them for an interview. */
export function interviewerBooked(app: Application, job: Job, interview: InterviewRecord, interviewer: User, rescheduled = false) {
  const minutes = interview.durationMinutes ?? 45
  return {
    to: interviewer.email,
    kind: 'interviewer_booked',
    applicationId: app.id,
    subject: `${rescheduled ? 'Rescheduled' : 'Interview booked'}: ${app.name} · ${stageName(interview.stage)} on ${formatDateTime(interview.scheduledFor!)}`,
    body: `Hi ${interviewer.name.split(' ')[0]},

HR has ${rescheduled ? 'moved' : 'scheduled'} an interview for you.

Candidate: ${app.name}
Role: ${job.title}
Stage: ${interview.stage} · ${stageName(interview.stage)}
When: ${formatDateTime(interview.scheduledFor!)} (${minutes} minutes)

Read the resume and submit feedback after the call: ${appLink(`/talent/interviewer/${app.id}`)}`,
    ics: {
      filename: 'rhevix-interview.ics',
      content: buildIcs({
        uid: interview.id,
        start: interview.scheduledFor!,
        minutes,
        summary: `Rhevix interview — ${app.name}`,
        description: `${job.title} · ${stageName(interview.stage)}`,
        attendees: [app.email, interviewer.email],
      }),
    },
  }
}

export function interviewConfirmed(app: Application, job: Job, interview: InterviewRecord, interviewer: User, rescheduled = false) {
  const minutes = interview.durationMinutes ?? 45
  return {
    to: app.email,
    kind: 'interview_confirmed',
    applicationId: app.id,
    subject: `${rescheduled ? 'Interview rescheduled' : 'Interview scheduled'} — ${stageName(interview.stage)} on ${formatDateTime(interview.scheduledFor!)}`,
    body: `Hi ${app.name.split(' ')[0]},

Our hiring team has ${rescheduled ? 'moved' : 'scheduled'} your ${stageName(interview.stage)} for ${job.title}.

When: ${formatDateTime(interview.scheduledFor!)}
Length: ${minutes} minutes
With: ${interviewer.name}
Format: Video call. The meeting link is in the calendar invite.

If this time does not work for you, reply to this email and we will find another one.

Details are also in your candidate portal: ${appLink('/careers/portal')}`,
    ics: {
      filename: 'rhevix-interview.ics',
      content: buildIcs({
        uid: interview.id,
        start: interview.scheduledFor!,
        minutes,
        summary: `Rhevix interview — ${stageName(interview.stage)}`,
        description: `${app.name} · ${job.title}\nInterviewer: ${interviewer.name}`,
        attendees: [app.email, interviewer.email],
      }),
    },
  }
}

export function stageAdvanced(app: Application, job: Job, stage: number) {
  return {
    to: app.email,
    kind: 'stage_advanced',
    applicationId: app.id,
    subject: `You moved to Stage ${stage} — ${job.title}`,
    body: `Hi ${app.name.split(' ')[0]},

Your feedback was positive, and your application has moved to Stage ${stage} · ${stageName(stage as 1 | 2 | 3 | 4)} for ${job.title}.

Our hiring team will schedule the next interview and email you the date and time.

Check your status: ${appLink('/careers/portal')}`,
  }
}

export function rejected(app: Application, job: Job, reason?: string) {
  return {
    to: app.email,
    kind: 'rejected',
    applicationId: app.id,
    subject: `Your application for ${job.title}`,
    body: `Hi ${app.name.split(' ')[0]},

Thank you for the time you gave us for ${job.title}. We are not moving forward with your application at this stage.

${reason ? `${reason}\n` : ''}We keep strong profiles on file and will reach out when a closer fit opens.

With appreciation,
Rhevix Talent`,
  }
}

export function selected(app: Application, job: Job) {
  return {
    to: app.email,
    kind: 'selected',
    applicationId: app.id,
    subject: `You have been selected — ${job.title}`,
    body: `Hi ${app.name.split(' ')[0]},

All four interview stages are complete and the team has selected you for ${job.title} at Rhevix.

Our talent team will contact you with the offer and next steps. Congratulations.

Rhevix Talent`,
  }
}

export function interviewReminder(app: Application, job: Job, interview: InterviewRecord, interviewer: User) {
  return {
    to: app.email,
    kind: 'interview_reminder',
    applicationId: app.id,
    subject: `Reminder: your interview tomorrow — ${job.title}`,
    body: `Hi ${app.name.split(' ')[0]},

A reminder for your ${stageName(interview.stage)} tomorrow.

When: ${formatDateTime(interview.scheduledFor!)}
With: ${interviewer.name}

Join from the calendar invite in your inbox. If you cannot make it, reply to this email and the team will reschedule.

Rhevix Talent`,
  }
}

export function interviewerReminder(app: Application, job: Job, interview: InterviewRecord, interviewer: User) {
  return {
    to: interviewer.email,
    kind: 'interviewer_reminder',
    applicationId: app.id,
    subject: `Reminder: ${app.name} tomorrow — ${stageName(interview.stage)}`,
    body: `Hi ${interviewer.name.split(' ')[0]},

Your interview with ${app.name} is tomorrow.

When: ${formatDateTime(interview.scheduledFor!)}
Role: ${job.title}

Open the candidate file: ${appLink(`/talent/interviewer/${app.id}`)}`,
  }
}

export function hrAttention(app: Application, job: Job, reason: string) {
  return {
    to: process.env.HR_EMAIL || 'hr@rhevix.com',
    kind: 'hr_attention',
    applicationId: app.id,
    subject: `HR attention: ${app.name} · ${job.title}`,
    body: `${reason}

Candidate: ${app.name}
Role: ${job.title}
Status: ${app.status.replace('_', ' ')}
Open: ${appLink(`/talent/hr/applications/${app.id}`)}`,
  }
}

export function buildIcs(input: {
  uid: string
  start: string
  minutes: number
  summary: string
  description: string
  attendees: string[]
}) {
  const start = new Date(input.start)
  const end = new Date(start.getTime() + input.minutes * 60000)
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const escape = (v: string) => v.replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rhevix Talent//Interview//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${input.uid}@talent.rhevix.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(input.summary)}`,
    `DESCRIPTION:${escape(input.description)}`,
    'LOCATION:Video call',
    ...input.attendees.map((email) => `ATTENDEE;RSVP=TRUE:mailto:${email}`),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
}
