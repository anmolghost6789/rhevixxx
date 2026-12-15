/**
 * Read-only view of the hiring data for the public careers pages
 * (/careers, /careers/[id], /careers/[id]/apply). HR edits the same data in
 * /talent/hr, so a role appears here as soon as it is published.
 *
 * Server code only: it reads the store directly.
 */
import { jobById, readStore } from "./store";
import { STAGES } from "./types";
import type { Job as StoreJob } from "./types";

export type Stage = { n: number; name: string; short: string; focus: string };

/** A published job without internal fields (interviewer assignments, status). */
export type Job = Omit<StoreJob, "stageInterviewers" | "status">;

export type JobsResult = { status: "ok" | "error"; jobs: Job[]; stages: Stage[] };

export const stages = (): Stage[] => STAGES.map(({ n, name, short, focus }) => ({ n, name, short, focus }));

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropped on purpose: internal fields
const toPublic = ({ stageInterviewers: _s, status: _st, ...job }: StoreJob): Job => job;

/** Where candidates track their stage and see their interview schedule. */
export const portalUrl = () => "/careers/portal";

export const isJobId = (id: string) => /^[a-z0-9-]{1,48}$/i.test(id);

export async function getJobs(): Promise<JobsResult> {
  try {
    const store = await readStore();
    const jobs = store.jobs
      .filter((j) => j.status === "published")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toPublic);
    return { status: "ok", jobs, stages: stages() };
  } catch (err) {
    console.error("[careers] Could not read jobs", err);
    return { status: "error", jobs: [], stages: stages() };
  }
}

/** A published job, or null if it does not exist, is a draft or is closed. */
export async function getJob(id: string): Promise<{ job: Job; stages: Stage[] } | null> {
  if (!isJobId(id)) return null;
  const job = jobById(await readStore(), id);
  if (!job || job.status !== "published") return null;
  return { job: toPublic(job), stages: stages() };
}
