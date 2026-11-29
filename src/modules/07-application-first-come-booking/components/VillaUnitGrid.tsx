import type { Unit } from "@/domain/types";
import { UnitTile, tileStateFor } from "./UnitTile";

/** Villas have no tower/floor structure — a flat grid of available plots stands in for the picker. */
export function VillaUnitGrid({
  units,
  selectedUnitId,
  onSelectUnit,
}: {
  units: Unit[];
  selectedUnitId?: string;
  onSelectUnit: (unit: Unit) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Click on a villa to see details</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {units.map((unit) => (
          <UnitTile
            key={unit.id}
            unit={unit}
            state={tileStateFor(unit, unit.id === selectedUnitId)}
            filteredOut={false}
            onSelect={() => onSelectUnit(unit)}
          />
        ))}
      </div>
    </div>
  );
}
