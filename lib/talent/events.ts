import type { Store, WorkflowEvent, WorkflowEventName } from './types'

/**
 * The workflow spine. Application actions emit named events, and the log keeps
 * what happened so the same events can later drive Vercel Queues or Workflows
 * without changing the routes that raise them.
 *
 *   application.created  → confirmation email, stage 1, interviewer slot request
 *   interview.assigned   → interviewer notified
 *   interview.scheduled  → calendar event, both parties notified
 *   interview.completed  → rules decide the next stage
 *   candidate.shortlisted / candidate.rejected — set by HR or the rules
 */
export function emitEvent(
  store: Store,
  name: WorkflowEventName,
  input: { applicationId: string; detail?: string },
): WorkflowEvent {
  const event: WorkflowEvent = {
    id: `wf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    applicationId: input.applicationId,
    detail: input.detail ?? '',
    at: new Date().toISOString(),
  }
  store.workflowEvents = store.workflowEvents ?? []
  store.workflowEvents.unshift(event)
  return event
}
