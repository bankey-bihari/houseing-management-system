import { ArrowUpDown, DoorOpen, Footprints, Sofa } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { BHK_LABEL, BHK_WIDTH_PERCENT, ROOM_STATUS_DOT_CLASSES } from "./planStyles";

const STATUS_LEGEND = [
  { status: "available" as const, label: "Available" },
  { status: "hold" as const, label: "Hold" },
  { status: "booked" as const, label: "Booked" },
  { status: "selected" as const, label: "Selected" },
];

const FACILITIES = [
  { icon: Footprints, label: "Staircase" },
  { icon: ArrowUpDown, label: "Lift" },
  { icon: DoorOpen, label: "Passage" },
  { icon: Sofa, label: "Lobby" },
];

/**
 * Room *color* on the floor plate means availability status; room *size*
 * means BHK — so the legend keys each separately rather than conflating
 * them into one color swatch.
 */
export function FloorPlateLegend() {
  return (
    <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-3 sm:grid-cols-3">
      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Unit Size</p>
        <div className="flex items-end gap-3 text-xs text-muted-foreground">
          {([1, 2, 3] as const).map((bhk) => (
            <span key={bhk} className="flex flex-col items-center gap-1">
              <span
                className="rounded-sm border border-border bg-muted/60"
                style={{ width: `${BHK_WIDTH_PERCENT[bhk] * 0.9}px`, height: `${BHK_WIDTH_PERCENT[bhk] * 0.9}px` }}
              />
              {BHK_LABEL[bhk]}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Facilities</p>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {FACILITIES.map((f) => (
            <span key={f.label} className="flex items-center gap-1.5">
              <f.icon aria-hidden className="size-3.5" />
              {f.label}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Availability</p>
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
          {STATUS_LEGEND.map((s) => (
            <span key={s.status} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", ROOM_STATUS_DOT_CLASSES[s.status])} />
              {s.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
