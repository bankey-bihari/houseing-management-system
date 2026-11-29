import { cn } from "@/shared/lib/utils";
import type { Unit } from "@/domain/types";
import { facingLetter } from "./planStyles";

export type TileVisualState = "available" | "hold" | "booked" | "selected" | "dimmed";

export function tileStateFor(unit: Unit, isSelected: boolean): TileVisualState {
  if (isSelected) return "selected";
  if (unit.status === "payment-in-progress") return "hold";
  if (unit.status === "available") return "available";
  return "booked";
}

/** 1BHK draws smallest, 3BHK largest — a floor-plan reads room size at a glance, not just a label. */
const BHK_SIZE_CLASSES: Record<number, string> = {
  1: "size-16 text-[10px]",
  2: "size-20 text-xs",
  3: "size-24 text-sm",
};

function bhkSizeClasses(propertyType: string): string {
  const match = /^(\d+)\s*BHK/i.exec(propertyType.trim());
  const bhk = match ? Number(match[1]) : 2;
  return BHK_SIZE_CLASSES[bhk] ?? BHK_SIZE_CLASSES[2];
}

// Chamfered top-left corner — reads as an architectural room outline rather than a plain box.
const ROOM_CLIP_PATH = "polygon(14px 0, 100% 0, 100% 100%, 0 100%, 0 14px)";

const STATE_CLASSES: Record<TileVisualState, string> = {
  available: "border-badge-create/50 bg-badge-create/10 text-foreground hover:border-primary hover:bg-badge-create/20",
  hold: "border-badge-approve/50 bg-badge-approve/15 text-foreground",
  booked: "border-destructive/40 bg-destructive/10 text-foreground",
  selected: "border-primary bg-primary text-primary-foreground shadow-sm",
  dimmed: "border-border bg-muted/50 text-muted-foreground opacity-50",
};

/** One clickable unit slot on the floor plate grid (F06-003's Select Property step). */
export function UnitTile({
  unit,
  state,
  filteredOut,
  doorSide = "bottom",
  onSelect,
}: {
  unit: Unit;
  state: TileVisualState;
  filteredOut: boolean;
  /** Which edge opens onto the corridor — top-row units door south, bottom-row units door north. */
  doorSide?: "top" | "bottom";
  onSelect: () => void;
}) {
  const isBookable = unit.status === "available";
  const facing = facingLetter(unit.facing);
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={filteredOut}
      title={filteredOut ? `${unit.unitNo} doesn't match your filters` : `${unit.unitNo} — ${unit.facing ?? "facing unknown"}`}
      style={{ clipPath: ROOM_CLIP_PATH }}
      className={cn(
        "relative flex flex-col items-center justify-center gap-0.5 border px-1.5 text-center font-medium transition-colors",
        bhkSizeClasses(unit.propertyType),
        filteredOut ? STATE_CLASSES.dimmed : STATE_CLASSES[state],
        !filteredOut && "cursor-pointer",
        filteredOut && "cursor-not-allowed",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute h-1 w-3 -translate-x-1/2 rounded-full",
          doorSide === "bottom" ? "bottom-0 left-1/2 translate-y-1/2" : "top-0 left-1/2 -translate-y-1/2",
          state === "selected" ? "bg-primary-foreground/60" : "bg-background",
        )}
      />
      {facing ? (
        <span
          aria-hidden
          className={cn(
            "absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full border text-[9px] font-semibold",
            state === "selected"
              ? "border-primary-foreground/40 bg-primary text-primary-foreground"
              : "border-background bg-card text-muted-foreground shadow-sm",
          )}
        >
          {facing}
        </span>
      ) : null}
      <span className="font-tabular font-semibold">{unit.unitNo}</span>
      <span className={cn("text-[0.85em] opacity-90", state === "selected" ? "text-primary-foreground/85" : "text-muted-foreground")}>
        {unit.propertyType}
      </span>
      {!isBookable && !filteredOut ? (
        <span className={cn("text-[0.75em] capitalize", state === "selected" ? "text-primary-foreground/85" : "text-muted-foreground")}>
          {unit.status === "payment-in-progress" ? "on hold" : "booked"}
        </span>
      ) : null}
    </button>
  );
}
