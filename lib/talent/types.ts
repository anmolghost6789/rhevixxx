export type Role = 'hr' | 'interviewer'

export type User = {
  id: string
  name: string
  email: string
  role: Role
  title: string
  /** `salt:hash` from scrypt. Missing means the demo password still works. */
  passwordHash?: string
  /** Incremented on password reset / sign-out-all to invalidate older cookies. */
  sessionVersion?: number
}

export type StageNumber = 1 | 2 | 3 | 4

export type Job = {
  id: string
  title: string
  team: string
  location: string
  mode: 'Remote' | 'Hybrid' | 'On-site'
  employment: 'Full-time' | 'Contract'
  experience: string
  summary: string
  responsibilities: string[]
  requirements: string[]
  status: 'draft' | 'published' | 'closed'
  createdAt: string
  /** Interviewer id for each stage. Empty string means "assign automatically". */
  stageInterviewers: Record<string, string>
}

export type ApplicationStatus = 'active' | 'hold' | 'rejected' | 'selected'

export type CvScreeningStatus = 'scored' | 'not_configured' | 'no_text' | 'error'

export type CvScreeningBand = 'strong' | 'possible' | 'weak'

/** Result of the automatic first-round CV screening. */
export type CvScreening = {
  status: CvScreeningStatus
  /** 0-100, or null when nothing was scored. */
  score: number | null
  band: CvScreeningBand | null
  /** One short reason from the model, or the fallback message. */
  reason: string
  model: string
  at: string
  /** Staff member who ran it again, when not automatic. */
  by?: string
}

/** Extra details from the careers application form. All optional for older records. */
export type CandidateProfile = {
  currentTitle?: string
  currentCompany?: string
  experienceYears?: string
  relevantYears?: string
  currentCtc?: string
  expectedCtc?: string
  relocate?: string
  workMode?: string
  education?: string
  institution?: string
  graduationYear?: string
  skills?: string
  github?: string
  portfolio?: string
  source?: string
  referrer?: string
  availability?: string
}

export type Application = {
  id: string
  jobId: string
  name: string
  email: string
  phone: string
  location: string
  linkedin: string
  notice: string
  note: string
  resumeFile: string | null
  resumeName: string
  stage: StageNumber
  status: ApplicationStatus
  createdAt: string
  screening?: CvScreening | null
  profile?: CandidateProfile
}

export type InterviewStatus = 'awaiting_slots' | 'awaiting_candidate' | 'scheduled' | 'completed' | 'skipped' | 'cancelled'

export type FeedbackDecision = 'pass' | 'fail' | 'hold'

export type Feedback = {
  decision: FeedbackDecision
  rating: number
  strengths: string
  concerns: string
  notes: string
  interviewerId: string
  submittedAt: string
}

export type InterviewRecord = {
  id: string
  applicationId: string
  stage: StageNumber
  interviewerId: string
  status: InterviewStatus
  /** Legacy: times once offered by interviewers. HR now schedules directly. */
  slots: string[]
  scheduledFor: string | null
  /** Length set by HR when scheduling. Defaults to 45. */
  durationMinutes?: number
  /** Set when the meeting was created in Google Calendar. */
  calendarEventId?: string | null
  /** Set by the reminder cron so a candidate is not reminded twice. */
  reminderSentAt?: string | null
  feedback: Feedback | null
  createdAt: string
  updatedAt: string
}

export type EventKind = 'apply' | 'stage' | 'status' | 'interview' | 'feedback' | 'email' | 'note' | 'job' | 'screening'

export type TimelineEvent = {
  id: string
  applicationId: string
  at: string
  actor: string
  kind: EventKind
  message: string
}

export type EmailRecord = {
  id: string
  to: string
  subject: string
  body: string
  at: string
  kind: string
  applicationId?: string
  /** False means it was written to the outbox instead of sent by Resend. */
  sent: boolean
}

export type WorkflowEventName =
  | 'application.created'
  | 'resume.processed'
  | 'candidate.shortlisted'
  | 'interviewer.assigned'
  | 'interview.scheduled'
  | 'interview.completed'
  | 'candidate.rejected'
  | 'candidate.hold'

/** Emitted by the app and ready to feed Vercel Queues / Workflows. */
export type WorkflowEvent = {
  id: string
  name: WorkflowEventName
  applicationId: string
  detail: string
  at: string
}

export type PasswordResetToken = {
  token: string
  userId: string
  email: string
  createdAt: string
  expiresAt: string
  usedAt?: string | null
}

export type CandidateAccessToken = {
  token: string
  email: string
  createdAt: string
  expiresAt: string
  usedAt?: string | null
}

export type Store = {
  users: User[]
  jobs: Job[]
  applications: Application[]
  interviews: InterviewRecord[]
  events: TimelineEvent[]
  emails: EmailRecord[]
  workflowEvents?: WorkflowEvent[]
  resetTokens?: PasswordResetToken[]
  candidateTokens?: CandidateAccessToken[]
}

export const STAGES: { n: StageNumber; key: string; name: string; short: string; focus: string }[] = [
  { n: 1, key: 'screening', name: 'Technical Screening', short: 'Screening', focus: 'Core skills and problem solving' },
  { n: 2, key: 'deep-dive', name: 'Technical Deep Dive', short: 'Deep Dive', focus: 'System design and depth' },
  { n: 3, key: 'managerial', name: 'Managerial / Project Discussion', short: 'Managerial', focus: 'Ownership and delivery' },
  { n: 4, key: 'final', name: 'Final Discussion', short: 'Final', focus: 'Values, motivation and offer fit' },
]

export function stageInfo(n: StageNumber) {
  return STAGES[n - 1]
}

export function stageName(n: StageNumber) {
  return stageInfo(n).name
}

export const STATUS_LABEL: Record<ApplicationStatus, string> = {
  active: 'In progress',
  hold: 'On hold',
  rejected: 'Rejected',
  selected: 'Selected',
}

export const INTERVIEW_LABEL: Record<InterviewStatus, string> = {
  awaiting_slots: 'Waiting for HR to schedule',
  awaiting_candidate: 'Waiting for HR to schedule',
  scheduled: 'Scheduled',
  completed: 'Feedback submitted',
  skipped: 'Skipped by HR',
  cancelled: 'Cancelled',
}
