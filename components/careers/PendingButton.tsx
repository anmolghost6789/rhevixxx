"use client";
import { useFormStatus } from "react-dom";
import { ArrowRight } from "@/components/Icons";

/** Site-styled submit button for server-action forms; shows progress while pending. */
export function PendingButton({ children, pendingLabel = "Working…", className = "btn btn-brand btn-md" }: { children: React.ReactNode; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingLabel : <>{children} <ArrowRight className="arr" /></>}
    </button>
  );
}
