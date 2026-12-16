/**
 * Receives a job application from /careers/[id]/apply and puts it straight into
 * the hiring pipeline: CV screening, a confirmation email to the candidate, and
 * a "schedule Stage 1" request to HR.
 */
import { revalidatePath } from "next/cache";
import { checkRateLimit } from "@/lib/rate-limit";
import { submitApplication } from "@/lib/talent/apply";
import { setCandidateCookie } from "@/lib/talent/auth";
import { isJobId, portalUrl } from "@/lib/talent/careers";

const MESSAGES: Record<string, string> = {
  details: "Check the required fields: name, email, phone, city, experience, notice period and qualification.",
  resume: "Attach your resume before you submit.",
  size: "The resume is larger than 4 MB. Upload a smaller file.",
  type: "Use a valid PDF, DOC, DOCX or RTF file.",
  job: "This role is no longer open.",
  duplicate: "You already have a live application for this role. Verify your email in the candidate portal to check its status.",
};
const STATUS: Record<string, number> = { job: 404, duplicate: 409, size: 413, type: 415 };

const fail = (error: string, status = 400) => Response.json({ error: MESSAGES[error] ?? error, code: error }, { status });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const rl = checkRateLimit(request, "apply", { limit: 10, windowMs: 10 * 60_000 });
  if (!rl.ok) {
    return Response.json(
      { error: "Too many submissions. Please try again shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  const { id } = await params;
  if (!isJobId(id)) return fail("job", 404);

  let form: FormData;
  try { form = await request.formData(); } catch { return fail("details"); }

  const website = form.get("website");
  if (typeof website === "string" && website.trim()) return Response.json({ ok: true }); // honeypot
  if (form.get("consent") !== "on") return fail("Please confirm consent so we can process your application.");

  let result: Awaited<ReturnType<typeof submitApplication>>;
  try { result = await submitApplication(id, form, "rhevix.com/careers"); }
  catch (err) {
    console.error("[careers] Application failed", err);
    return fail("We could not submit your application just now. Please try again in a few minutes.", 500);
  }

  if (!result.ok) {
    if (result.error === "duplicate") {
      // Do NOT set a candidate cookie on duplicate submission — that would let
      // anyone who guesses an email view that candidate's portal and resume.
      return Response.json({ error: MESSAGES.duplicate, code: "duplicate", portal: portalUrl() }, { status: 409 });
    }
    return fail(result.error, STATUS[result.error] ?? 400);
  }

  await setCandidateCookie(result.application.email);
  revalidatePath("/talent/hr");
  revalidatePath("/talent/hr/applications");
  revalidatePath("/talent/interviewer");
  return Response.json({ ok: true, portal: portalUrl() });
}
