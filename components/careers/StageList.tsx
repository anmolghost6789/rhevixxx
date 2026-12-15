import type { Stage } from "@/lib/talent/careers";

const DETAIL: Record<number, string> = {
  1: "A conversation with the hiring manager about your core skills and how you solve problems.",
  2: "System design and depth: the trade-offs you make when the system has to hold up.",
  3: "How you run projects, work with clients and take ownership of delivery.",
  4: "Motivation, fit and the offer conversation with the team lead.",
};

/** The four interview stages. `compact` drops the longer description, for the role page. */
export function StageList({ stages, compact = false }: { stages: Stage[]; compact?: boolean }) {
  return (
    <ol className={`stages stages-4${compact ? " stages-compact" : ""}`}>
      {stages.map((s) => (
        <li key={s.n} className={`stage${compact ? "" : " card reveal"}`}>
          <span className="n">STAGE {String(s.n).padStart(2, "0")}</span>
          <h3>{s.name}</h3>
          <p className="body">{s.focus}</p>
          {!compact && DETAIL[s.n] && <p className="body stage-detail">{DETAIL[s.n]}</p>}
        </li>
      ))}
    </ol>
  );
}
