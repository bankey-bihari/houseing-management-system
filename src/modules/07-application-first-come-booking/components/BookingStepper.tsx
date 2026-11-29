import { Check } from "lucide-react";
import { cn } from "@/shared/lib/utils";

/** The 5-step citizen booking journey this module's wizard walks through. */
export const BOOKING_WIZARD_STEPS = [
  { id: "select-property", label: "Select Property" },
  { id: "applicant-details", label: "Applicant Details" },
  { id: "review", label: "Review & Confirm" },
  { id: "payment", label: "Payment" },
  { id: "confirmed", label: "Booking Confirmed" },
] as const;

/**
 * Horizontal numbered-circle progress indicator for the "Book Your Home"
 * wizard (F07-001). `currentStep` is 1-indexed to match the step numbers
 * shown to the citizen.
 */
export function BookingStepper({ currentStep }: { currentStep: number }) {
  return (
    <ol className="flex w-full items-start" aria-label="Booking steps">
      {BOOKING_WIZARD_STEPS.map((step, i) => {
        const stepNumber = i + 1;
        const isDone = stepNumber < currentStep;
        const isCurrent = stepNumber === currentStep;
        const isLast = i === BOOKING_WIZARD_STEPS.length - 1;

        return (
          <li key={step.id} className={cn("flex items-start", !isLast && "flex-1")}>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  isDone && "bg-primary text-primary-foreground",
                  isCurrent && "bg-primary text-primary-foreground ring-4 ring-primary/20",
                  !isDone && !isCurrent && "bg-muted text-muted-foreground",
                )}
              >
                {isDone ? <Check aria-hidden className="size-4" /> : stepNumber}
              </span>
              <span
                className={cn(
                  "max-w-20 text-center text-xs font-medium",
                  isCurrent ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </div>
            {!isLast ? (
              <span
                aria-hidden
                className={cn("mx-2 mt-4 h-0.5 flex-1", stepNumber < currentStep ? "bg-primary" : "bg-border")}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
