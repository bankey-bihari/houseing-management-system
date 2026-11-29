import { cn } from "@/shared/lib/utils";

const OPTIONS = [
  {
    value: "regular" as const,
    title: "Regular Booking",
    description: "Pay the booking amount and complete the process.",
  },
  {
    value: "home-loan" as const,
    title: "Home Loan Booking",
    description: "Book now and complete payment through a bank loan.",
  },
];

export function BookingTypeSelector({
  value,
  onChange,
}: {
  value: "regular" | "home-loan";
  onChange: (value: "regular" | "home-loan") => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
            value === opt.value ? "border-primary bg-accent" : "border-border hover:bg-accent/50",
          )}
        >
          <span
            className={cn(
              "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2",
              value === opt.value ? "border-primary" : "border-input",
            )}
          >
            {value === opt.value ? <span className="size-2 rounded-full bg-primary" /> : null}
          </span>
          <span>
            <span className={cn("block text-sm font-medium", value === opt.value && "text-primary")}>{opt.title}</span>
            <span className="text-xs text-muted-foreground">{opt.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
