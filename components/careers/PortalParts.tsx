import type { ApplicationStatus, StageNumber, TimelineEvent } from "@/lib/talent/types";
import { STAGES } from "@/lib/talent/types";
import { formatDateTime } from "@/lib/talent/utils";

const STATUS_LABEL: Record<ApplicationStatus, string> = { active: "In progress", hold: "On hold", rejected: "Closed", selected: "Selected" };

export function StatusPill({ status }: { status: ApplicationStatus }) {
  return <span className={`status-pill ${status}`}>{STATUS_LABEL[status]}</span>;
}

/** The four stages as a progress track: done, current, upcoming. */
export function StageTrack({ stage, status }: { stage: StageNumber; status: ApplicationStatus }) {
  const allDone = status === "selected";
  return (
    <ol className="stage-track" aria-label={`Stage ${stage} of ${STAGES.length}`}>
      {STAGES.map((s) => {
        const state = allDone || s.n < stage ? "done" : s.n === stage ? (status === "rejected" ? "stopped" : "current") : "next";
        return (
          <li key={s.n} className={state} aria-current={state === "current" ? "step" : undefined}>
            <span className="dot">{state === "done" ? "✓" : s.n}</span>
            <span className="name">{s.short}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Candidate-facing activity history. */
export function Timeline({ events, limit = 6 }: { events: TimelineEvent[]; limit?: number }) {
  const list = events.slice(0, limit);
  if (!list.length) return <p className="body">No activity yet.</p>;
  return (
    <ol className="timeline">
      {list.map((e) => (
        <li key={e.id}>
          <p>{e.message}</p>
          <span>{e.actor} · {formatDateTime(e.at)}</span>
        </li>
      ))}
    </ol>
  );
}
