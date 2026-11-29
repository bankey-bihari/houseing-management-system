import { forwardRef } from "react";
import { ArrowUpDown, Check, Footprints, Navigation, Sofa, Sprout } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { Unit } from "@/domain/types";
import { BHK_WIDTH_PERCENT, ROOM_STATUS_CLASSES, bhkBucket, facingLetter, roomStatusFor } from "./planStyles";

const CORE_WIDTH = 12;
const ROW1 = { top: 0, height: 42 };
const ROW2 = { top: 58, height: 42 };

interface ColumnRect {
  left: number;
  width: number;
}

/**
 * Column widths follow the BHK occupying that column (3BHK widest, 1BHK
 * narrowest — planStyles.BHK_WIDTH_PERCENT), scaled so the four unit columns
 * plus the fixed-width core always sum to 100%. Slots 1/5, 2/6, 3/7, 4/8
 * share a column, so a mismatched BHK between the top and bottom unit in
 * the same column takes the wider of the two rather than overlapping.
 */
function computeColumns(units: Unit[]): [ColumnRect, ColumnRect, ColumnRect, ColumnRect] {
  const widthForSlot = (slot: number) => {
    const unit = units.find((u) => u.positionOnFloor === slot);
    return unit ? BHK_WIDTH_PERCENT[bhkBucket(unit.propertyType)] : BHK_WIDTH_PERCENT[2];
  };
  const raw = [
    Math.max(widthForSlot(1), widthForSlot(5)),
    Math.max(widthForSlot(2), widthForSlot(6)),
    Math.max(widthForSlot(3), widthForSlot(7)),
    Math.max(widthForSlot(4), widthForSlot(8)),
  ];
  const scale = (100 - CORE_WIDTH) / raw.reduce((a, b) => a + b, 0);
  const widths = raw.map((w) => w * scale);
  let left = 0;
  const cols: ColumnRect[] = [];
  for (let i = 0; i < 4; i++) {
    cols.push({ left, width: widths[i] });
    left += widths[i];
    if (i === 1) left += CORE_WIDTH; // skip the core column after the left pair
  }
  return cols as [ColumnRect, ColumnRect, ColumnRect, ColumnRect];
}

const SLOT_COLUMN: Record<number, number> = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 0, 6: 1, 7: 2, 8: 3 };
const SLOT_ROW: Record<number, typeof ROW1> = { 1: ROW1, 2: ROW1, 3: ROW1, 4: ROW1, 5: ROW2, 6: ROW2, 7: ROW2, 8: ROW2 };

function slotRect(slot: number, cols: [ColumnRect, ColumnRect, ColumnRect, ColumnRect]) {
  const col = cols[SLOT_COLUMN[slot]];
  const row = SLOT_ROW[slot];
  return { left: col.left, width: col.width, top: row.top, height: row.height, row: slot <= 4 ? (1 as const) : (2 as const) };
}

const CORNER_PLANTS = [
  { x: 2, y: 4 },
  { x: 98, y: 4 },
  { x: 2, y: 96 },
  { x: 98, y: 96 },
];

function DoorArc({ x, y, flip }: { x: number; y: number; flip: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 20 20"
      className="pointer-events-none absolute size-4 text-foreground/40"
      style={{ left: `${x}%`, top: `${y}%`, transform: `translate(-50%, -50%) scale(1, ${flip ? -1 : 1})` }}
    >
      <path d="M2 2 A18 18 0 0 1 2 18" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="2" y1="2" x2="2" y2="18" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function UnitRoom({
  unit,
  cell,
  isSelected,
  filteredOut,
  onSelect,
}: {
  unit: Unit;
  cell: { left: number; top: number; width: number; height: number };
  isSelected: boolean;
  filteredOut: boolean;
  onSelect: () => void;
}) {
  const isBookable = unit.status === "available";
  const status = roomStatusFor(unit.status, isSelected);
  const facing = facingLetter(unit.facing);

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={filteredOut}
      title={`${unit.unitNo} — ${unit.propertyType}, ${unit.areas.carpet} sq.ft, ${unit.facing ?? "facing unknown"} (${status})`}
      style={{ left: `${cell.left}%`, top: `${cell.top}%`, width: `${cell.width}%`, height: `${cell.height}%` }}
      className={cn(
        "absolute flex flex-col items-center justify-center gap-0.5 border-2 p-1 text-center transition-colors",
        filteredOut ? "border-border bg-muted/50 opacity-40" : ROOM_STATUS_CLASSES[status],
        !filteredOut && "cursor-pointer",
        filteredOut && "cursor-not-allowed",
      )}
    >
      <span className="font-tabular text-xs font-bold whitespace-nowrap">{unit.unitNo}</span>
      <span className={cn("text-xs font-normal", status === "selected" ? "text-primary-foreground/85" : "text-foreground/80")}>
        {unit.propertyType}
      </span>
      <span className={cn("hidden text-xs font-normal sm:inline", status === "selected" ? "text-primary-foreground/70" : "text-muted-foreground")}>
        {unit.areas.carpet} sq.ft{facing ? ` · ${facing}` : ""}
      </span>
      {!isBookable && !filteredOut ? (
        <span className={cn("text-xs font-normal capitalize", status === "selected" ? "text-primary-foreground/85" : "text-muted-foreground")}>
          {unit.status === "payment-in-progress" ? "on hold" : "booked"}
        </span>
      ) : null}
      {isSelected ? (
        <Check aria-hidden className="absolute -top-2 -right-2 size-4 rounded-full bg-primary p-0.5 text-primary-foreground shadow" />
      ) : null}
    </button>
  );
}

export const FloorPlateGrid = forwardRef<
  HTMLDivElement,
  {
    floor: number;
    units: Unit[];
    selectedUnitId?: string;
    isFilteredOut: (unit: Unit) => boolean;
    onSelectUnit: (unit: Unit) => void;
  }
>(function FloorPlateGrid({ floor, units, selectedUnitId, isFilteredOut, onSelectUnit }, ref) {
  const bhkCounts = units.reduce<Record<number, number>>((acc, u) => {
    const b = bhkBucket(u.propertyType);
    acc[b] = (acc[b] ?? 0) + 1;
    return acc;
  }, {});
  const cols = computeColumns(units);

  return (
    <div ref={ref} className="flex flex-col gap-2 scroll-mt-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold">Floor {floor}</p>
          <p className="text-xs text-muted-foreground">
            {units.length} units
            {([3, 2, 1] as const)
              .filter((b) => bhkCounts[b])
              .map((b) => ` · ${bhkCounts[b]} × ${b}BHK`)
              .join("")}
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-full border border-border px-2 py-1 text-xs text-muted-foreground">
          <Navigation aria-hidden className="size-3" /> N
        </span>
      </div>

      <div className="relative w-full rounded-md border-[3px] border-foreground/70 bg-background" style={{ aspectRatio: "16 / 9" }}>
        {CORNER_PLANTS.map((p, i) => (
          <Sprout
            key={i}
            aria-hidden
            className="pointer-events-none absolute size-3.5 text-badge-create/50"
            style={{ left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%, -50%)" }}
          />
        ))}

        {units.map((unit) => {
          const cell = slotRect(unit.positionOnFloor ?? 0, cols);
          return (
            <UnitRoom
              key={unit.id}
              unit={unit}
              cell={cell}
              isSelected={unit.id === selectedUnitId}
              filteredOut={isFilteredOut(unit)}
              onSelect={() => onSelectUnit(unit)}
            />
          );
        })}

        {units.map((unit) => {
          const cell = slotRect(unit.positionOnFloor ?? 0, cols);
          return (
            <DoorArc
              key={`door-${unit.id}`}
              x={cell.left + cell.width / 2}
              y={cell.row === 1 ? 42 : 58}
              flip={cell.row === 2}
            />
          );
        })}

        {/* Passages */}
        <div
          className="absolute flex items-center justify-center border-y border-dashed border-border bg-muted/10 text-[9px] font-medium tracking-wide text-muted-foreground"
          style={{ left: "0%", top: "42%", width: `${cols[0].width + cols[1].width}%`, height: "16%" }}
        >
          PASSAGE
        </div>
        <div
          className="absolute flex items-center justify-center border-y border-dashed border-border bg-muted/10 text-[9px] font-medium tracking-wide text-muted-foreground"
          style={{ left: `${100 - cols[2].width - cols[3].width}%`, top: "42%", width: `${cols[2].width + cols[3].width}%`, height: "16%" }}
        >
          PASSAGE
        </div>

        {/* Core: staircase / lift / lobby */}
        <div
          className="absolute flex flex-col items-center justify-center gap-0.5 border-2 border-border bg-muted/40 text-muted-foreground"
          style={{ left: `${cols[1].left + cols[1].width}%`, top: "0%", width: `${CORE_WIDTH}%`, height: "42%" }}
        >
          <span className="text-[8px]">UP</span>
          <Footprints aria-hidden className="my-0.5 size-4" />
          <span className="text-[8px]">DN</span>
        </div>
        <div
          className="absolute flex flex-col items-center justify-center gap-0.5 border-2 border-border bg-card text-foreground"
          style={{ left: `${cols[1].left + cols[1].width}%`, top: "42%", width: `${CORE_WIDTH}%`, height: "16%" }}
        >
          <ArrowUpDown aria-hidden className="size-3.5" />
          <span className="text-[8px] font-semibold">LIFT</span>
        </div>
        <div
          className="absolute flex flex-col items-center justify-center gap-0.5 border-2 border-dashed border-border bg-muted/20 text-muted-foreground"
          style={{ left: `${cols[1].left + cols[1].width}%`, top: "58%", width: `${CORE_WIDTH}%`, height: "42%" }}
        >
          <Sofa aria-hidden className="size-3.5" />
          <span className="text-[8px] font-medium">LOBBY</span>
        </div>
      </div>

      <div className="flex flex-col items-center gap-0.5 self-center text-muted-foreground">
        <div className="h-0 w-0 border-x-4 border-b-[6px] border-x-transparent border-b-badge-create" />
        <span className="text-[9px] font-semibold tracking-wide">ENTRANCE</span>
      </div>
    </div>
  );
});
