import type { Application, ApplicationStatus, Feedback, InterviewRecord, Job, StageNumber, Store, User } from './types'
import { stageName } from './types'
import * as templates from './email'
import { queueEmail } from './email'
import { emitEvent } from './events'
import { createInterviewEvent, googleConfigured } from './google'
import { logEvent, newId } from './store'
import { formatDateTime } from './utils'

/** Pick the interviewer configured for the stage, else the least loaded one. */
export function pickInterviewer(store: Store, job: Job, stage: StageNumber): User | undefined {
  const configured = job.stageInterviewers[String(stage)]
  const byId = store.users.find((u) => u.id === configured && u.role === 'interviewer')
  if (byId) return byId

  const interviewers = store.users.filter((u) => u.role === 'interviewer')
  if (interviewers.length === 0) return undefined
  const load = new Map(interviewers.map((u) => [u.id, 0]))
  for (const i of store.interviews) {
    if (i.status !== 'completed' && i.status !== 'cancelled' && i.status !== 'skipped') {
      load.set(i.interviewerId, (load.get(i.interviewerId) ?? 0) + 1)
    }
  }
  return [...interviewers].sort((a, b) => (load.get(a.id) ?? 0) - (load.get(b.id) ?? 0))[0]
}

/**
 * Creates the interview record for a stage, with the role's default
 * interviewer as a suggestion, and asks HR to schedule it. HR picks the
 * interviewer and the time on the application page.
 * Returns undefined when there is no interviewer to suggest.
 */
export async function openStageInterview(
  store: Store,
  app: Application,
  job: Job,
  stage: StageNumber,
  options: { interviewerId?: string; actor?: string; reason?: string } = {},
): Promise<InterviewRecord | undefined> {
  const interviewer = options.interviewerId
    ? store.users.find((u) => u.id === options.interviewerId && u.role === 'interviewer')
    : pickInterviewer(store, job, stage)

  if (!interviewer) {
    await queueEmail(store, templates.hrAttention(app, job, `No interviewer is available for Stage ${stage}. Assign one in the role setup.`))
    logEvent(store, {
      applicationId: app.id,
      actor: 'System',
      kind: 'status',
      message: `Stage ${stage} could not open: no interviewer available. HR was notified.`,
    })
    return undefined
  }

  const existing = store.interviews.find(
    (i) => i.applicationId === app.id && i.stage === stage && i.status !== 'cancelled' && i.status !== 'skipped',
  )
  if (existing) return existing

  const now = new Date().toISOString()
  const interview: InterviewRecord = {
    id: newId('int'),
    applicationId: app.id,
    stage,
    interviewerId: interviewer.id,
    status: 'awaiting_slots',
    slots: [],
    scheduledFor: null,
    feedback: null,
    createdAt: now,
    updatedAt: now,
  }
  store.interviews.unshift(interview)

  logEvent(store, {
    applicationId: app.id,
    actor: options.actor ?? 'System',
    kind: 'interview',
    message: `Stage ${stage} · ${stageName(stage)} opened for ${interviewer.name}.${
      options.reason ? ` ${options.reason}` : ''
    } Waiting for HR to schedule.`,
  })
  emitEvent(store, 'interviewer.assigned', { applicationId: app.id, detail: `${stageName(stage)} · ${interviewer.name}` })
  await queueEmail(store, templates.scheduleNeeded(app, job, interview, interviewer))
  return interview
}

/** Moves the application to a stage and opens the interview automatically. */
export async function advanceTo(
  store: Store,
  app: Application,
  job: Job,
  stage: StageNumber,
  actor = 'System',
  options: { interviewerId?: string; notifyCandidate?: boolean; reason?: string } = {},
) {
  app.stage = stage
  app.status = 'active'
  logEvent(store, {
    applicationId: app.id,
    actor,
    kind: 'stage',
    message: `Moved to Stage ${stage} · ${stageName(stage)}.${options.reason ? ` ${options.reason}` : ''}`,
  })

  // A manual move forward closes any stale interview for this stage and opens a new one.
  for (const i of store.interviews) {
    if (i.applicationId === app.id && i.stage === stage && i.status === 'completed') {
      i.status = 'completed'
    }
  }

  if (options.notifyCandidate) {
    await queueEmail(store, templates.stageAdvanced(app, job, stage))
  }
  return openStageInterview(store, app, job, stage, { interviewerId: options.interviewerId, actor, reason: options.reason })
}

export function setStatus(
  store: Store,
  app: Application,
  status: ApplicationStatus,
  actor: string,
  reason: string,
) {
  const previous = app.status
  app.status = status
  logEvent(store, {
    applicationId: app.id,
    actor,
    kind: 'status',
    message: `Status changed from ${previous.replace('_', ' ')} to ${status.replace('_', ' ')}.${reason ? ` ${reason}` : ''}`,
  })
}

/**
 * Applies the candidate-handling rules after an interviewer submits feedback.
 * Pass moves ahead (or selects at stage 4), Fail rejects, Hold flags HR.
 */
export async function applyFeedbackRules(
  store: Store,
  app: Application,
  job: Job,
  interview: InterviewRecord,
  feedback: Feedback,
) {
  interview.feedback = feedback
  interview.status = 'completed'
  interview.updatedAt = new Date().toISOString()

  logEvent(store, {
    applicationId: app.id,
    actor: store.users.find((u) => u.id === feedback.interviewerId)?.name ?? 'Interviewer',
    kind: 'feedback',
    message: `Stage ${interview.stage} feedback: ${feedback.decision === 'pass' ? 'Pass' : feedback.decision === 'fail' ? 'Fail' : 'Hold'} (${feedback.rating}/5).`,
  })

  emitEvent(store, 'interview.completed', {
    applicationId: app.id,
    detail: `Stage ${interview.stage} · ${feedback.decision} (${feedback.rating}/5)`,
  })

  if (feedback.decision === 'fail') {
    setStatus(store, app, 'rejected', 'System', `Rejected after Stage ${interview.stage} feedback.`)
    emitEvent(store, 'candidate.rejected', { applicationId: app.id, detail: `Stage ${interview.stage} fail` })
    await queueEmail(store, templates.rejected(app, job, 'The team decided not to continue after the interview.'))
    return
  }

  if (feedback.decision === 'hold') {
    setStatus(store, app, 'hold', 'System', `Interviewer asked HR to review after Stage ${interview.stage}.`)
    emitEvent(store, 'candidate.hold', { applicationId: app.id, detail: `Stage ${interview.stage} hold` })
    await queueEmail(store, templates.hrAttention(app, job, `Interviewer marked a Hold at Stage ${interview.stage}. Review the feedback and decide.`))
    return
  }

  // Pass
  if (interview.stage >= 4) {
    setStatus(store, app, 'selected', 'System', 'Passed the final discussion. Selected automatically.')
    emitEvent(store, 'candidate.shortlisted', { applicationId: app.id, detail: 'Selected at final stage' })
    await queueEmail(store, templates.selected(app, job))
    return
  }

  const next = (interview.stage + 1) as StageNumber
  app.stage = next
  app.status = 'active'
  logEvent(store, {
    applicationId: app.id,
    actor: 'System',
    kind: 'stage',
    message: `Advanced to Stage ${next} · ${stageName(next)} after a Pass decision.`,
  })
  await queueEmail(store, templates.stageAdvanced(app, job, next))
  await openStageInterview(store, app, job, next, { actor: 'System' })
}

/** True when the interviewer already has another scheduled interview overlapping this window. */
export function hasConflict(store: Store, interview: InterviewRecord, interviewerId: string, startIso: string, minutes: number) {
  const start = new Date(startIso).getTime()
  const end = start + minutes * 60000
  return store.interviews.some((other) => {
    if (other.id === interview.id || other.interviewerId !== interviewerId || other.status !== 'scheduled' || !other.scheduledFor) return false
    const oStart = new Date(other.scheduledFor).getTime()
    const oEnd = oStart + (other.durationMinutes ?? 45) * 60000
    return start < oEnd && oStart < end
  })
}

/**
 * HR books (or moves) an interview: sets the interviewer and time, creates the
 * Google Calendar event with a Meet link when Google is connected, and emails
 * the candidate and the interviewer with a calendar invite.
 */
export async function scheduleInterview(
  store: Store,
  app: Application,
  job: Job,
  interview: InterviewRecord,
  input: { interviewerId: string; start: string; minutes: number; actor: string },
) {
  const interviewer = store.users.find((u) => u.id === input.interviewerId && u.role === 'interviewer')
  if (!interviewer) return { ok: false as const, error: 'interviewer' as const }
  if (hasConflict(store, interview, interviewer.id, input.start, input.minutes)) {
    return { ok: false as const, error: 'conflict' as const }
  }

  const rescheduled = interview.status === 'scheduled'
  interview.interviewerId = interviewer.id
  interview.scheduledFor = input.start
  interview.durationMinutes = input.minutes
  interview.status = 'scheduled'
  interview.slots = []
  interview.reminderSentAt = null
  interview.updatedAt = new Date().toISOString()

  let calendarNote = ''
  if (googleConfigured()) {
    const eventId = await createInterviewEvent({
      summary: `Rhevix interview — ${app.name} (${stageName(interview.stage)})`,
      description: `${job.title}\nInterviewer: ${interviewer.name}\nCandidate: ${app.name}`,
      start: input.start,
      minutes: input.minutes,
      attendees: [app.email, interviewer.email],
    })
    if (eventId) {
      interview.calendarEventId = eventId
      calendarNote = ' Google Calendar event created with a Meet link.'
    }
  }

  emitEvent(store, 'interview.scheduled', { applicationId: app.id, detail: `${stageName(interview.stage)} · ${formatDateTime(input.start)}` })
  logEvent(store, {
    applicationId: app.id,
    actor: input.actor,
    kind: 'interview',
    message: `Stage ${interview.stage} interview ${rescheduled ? 'moved to' : 'scheduled for'} ${formatDateTime(input.start)} (${input.minutes} min) with ${interviewer.name}.${calendarNote} Invites sent to both.`,
  })

  await queueEmail(store, templates.interviewConfirmed(app, job, interview, interviewer, rescheduled))
  await queueEmail(store, templates.interviewerBooked(app, job, interview, interviewer, rescheduled))
  return { ok: true as const }
}
