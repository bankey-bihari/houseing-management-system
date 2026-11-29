import { useMemo, useRef, useState } from "react";
import { Building2 } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import type { Unit } from "@/domain/types";
import { FloorPlateGrid } from "./FloorPlateGrid";
import { FloorPlateLegend } from "./FloorPlateLegend";

const ALL = "all";

/** Tower + BHK/facing filters, plus a scrollable stack of every floor's plate (F06-003). */
export function TowerFloorPicker({
  units,
  initialUnit,
  selectedUnitId,
  onSelectUnit,
}: {
  units: Unit[];
  initialUnit?: Unit;
  selectedUnitId?: string;
  onSelectUnit: (unit: Unit) => void;
}) {
  const towers = useMemo(
    () => Array.from(new Set(units.map((u) => u.tower!))).sort(),
    [units],
  );
  const [tower, setTower] = useState(initialUnit?.tower ?? towers[0]);
  const [activeFloor, setActiveFloor] = useState(initialUnit?.floor);
  const [bhk, setBhk] = useState(ALL);
  const [facing, setFacing] = useState(ALL);

  const floorsForTower = useMemo(
    () => Array.from(new Set(units.filter((u) => u.tower === tower).map((u) => u.floor!))).sort((a, b) => a - b),
    [units, tower],
  );

  const bhkOptions = useMemo(() => Array.from(new Set(units.map((u) => u.propertyType))).sort(), [units]);
  const facingOptions = useMemo(
    () => Array.from(new Set(units.map((u) => u.facing).filter((f): f is string => !!f))).sort(),
    [units],
  );

  const floorRefs = useRef<Map<number, HTMLDivElement>>(new Map());

  function selectTower(value: string) {
    setTower(value);
    const floors = Array.from(new Set(units.filter((u) => u.tower === value).map((u) => u.floor!))).sort(
      (a, b) => a - b,
    );
    setActiveFloor(floors[0]);
  }

  function scrollToFloor(floor: number) {
    setActiveFloor(floor);
    floorRefs.current.get(floor)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function isFilteredOut(unit: Unit) {
    if (bhk !== ALL && unit.propertyType !== bhk) return true;
    if (facing !== ALL && unit.facing !== facing) return true;
    return false;
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Tower</label>
          <Select value={tower} onValueChange={selectTower}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {towers.map((t) => (
                <SelectItem key={t} value={t}>Tower {t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Floor</label>
          <Select value={String(activeFloor)} onValueChange={(v) => scrollToFloor(Number(v))}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {floorsForTower.map((f) => (
                <SelectItem key={f} value={String(f)}>Floor {f}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">BHK Type</label>
          <Select value={bhk} onValueChange={setBhk}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All</SelectItem>
              {bhkOptions.map((b) => (
                <SelectItem key={b} value={b}>{b}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Facing</label>
          <Select value={facing} onValueChange={setFacing}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All</SelectItem>
              {facingOptions.map((f) => (
                <SelectItem key={f} value={f}>{f}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[10rem_1fr]">
        <div className="flex gap-2 overflow-x-auto sm:flex-col sm:gap-1.5 sm:overflow-visible">
          {towers.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => selectTower(t)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors",
                t === tower
                  ? "border-primary bg-accent text-primary"
                  : "border-border text-foreground hover:bg-accent",
              )}
            >
              <Building2 aria-hidden className="size-4" />
              Tower {t}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <p className="font-medium">Tower {tower}</p>
            <p className="text-xs text-muted-foreground">Scroll to browse every floor's plan</p>
          </div>

          <FloorPlateLegend />

          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {floorsForTower.map((f, i) => (
              <span key={f} className="flex items-center gap-1">
                {i > 0 ? <span className="text-muted-foreground">·</span> : null}
                <button
                  type="button"
                  onClick={() => scrollToFloor(f)}
                  className={cn(
                    "rounded px-1.5 py-0.5 font-medium transition-colors",
                    f === activeFloor ? "bg-accent text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Floor {f}
                </button>
              </span>
            ))}
          </nav>

          <div className="flex max-h-[32rem] flex-col gap-6 overflow-y-auto rounded-md border border-border p-3">
            {floorsForTower.map((f) => (
              <FloorPlateGrid
                key={f}
                ref={(el) => {
                  if (el) floorRefs.current.set(f, el);
                  else floorRefs.current.delete(f);
                }}
                floor={f}
                units={units
                  .filter((u) => u.tower === tower && u.floor === f)
                  .sort((a, b) => (a.positionOnFloor ?? 0) - (b.positionOnFloor ?? 0))}
                selectedUnitId={selectedUnitId}
                isFilteredOut={isFilteredOut}
                onSelectUnit={onSelectUnit}
              />
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Click on an available unit to see details</p>
        </div>
      </div>
    </div>
  );
}
