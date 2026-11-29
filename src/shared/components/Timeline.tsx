import { Check } from "lucide-react";
import { cn } from "@/shared/lib/utils";

export interface TimelineStep {
  id: string;
  title: string;
  description?: string;
  timestamp?: string;
  status: "complete" | "current" | "upcoming";
}

/**
 * Vertical milestone timeline — built for F06-005's "My Housing — Status
 * Timeline" screen (Applied → Verified → Booked → Paid → Allotted →
 * Registered → Possessed) but generic enough for any stage-based history.
 */
export function Timeline({ steps, className }: { steps: TimelineStep[]; className?: string }) {
  return (
    <ol className={cn("relative flex flex-col gap-6 border-l border-border pl-6", className)}>
      {steps.map((step) => (
        <li key={step.id} className="relative" aria-current={step.status === "current" ? "step" : undefined}>
          <span
            aria-hidden
            className={cn(
              "absolute top-0.5 -left-[1.6rem] flex size-4 items-center justify-center rounded-full border-2",
              step.status === "complete" && "border-badge-create bg-badge-create",
              step.status === "current" && "border-primary bg-background",
              step.status === "upcoming" && "border-border bg-background",
            )}
          >
            {step.status === "complete" ? (
              <Check className="size-2.5 text-badge-create-foreground" />
            ) : null}
          </span>
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p
                className={cn(
                  "text-sm font-medium",
                  step.status === "upcoming" && "text-muted-foreground",
                )}
              >
                {step.title}
              </p>
              {step.timestamp ? (
                <span className="text-xs text-muted-foreground">{step.timestamp}</span>
              ) : null}
            </div>
            {step.description ? (
              <p className="text-sm text-muted-foreground">{step.description}</p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
