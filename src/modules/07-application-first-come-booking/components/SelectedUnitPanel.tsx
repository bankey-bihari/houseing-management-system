import { Link } from "react-router-dom";
import { CheckCircle2, XCircle, Home } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { totalCost } from "@/domain/calculations";
import type { Unit } from "@/domain/types";

function formatInr(value: number): string {
  return `₹${value.toLocaleString("en-IN")}`;
}

export function SelectedUnitPanel({ unit }: { unit?: Unit }) {
  if (!unit) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Selected Unit Details</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
          <Home aria-hidden className="size-6" />
          Pick a unit from the floor plan to see its details here.
        </CardContent>
      </Card>
    );
  }

  const isAvailable = unit.status === "available";
  const rows: [string, string][] = [
    ["Unit No", unit.unitNo],
    ["BHK Type", unit.propertyType],
    ["Carpet Area", `${unit.areas.carpet} sq.ft`],
    ["Facing", unit.facing ?? "—"],
    ["Floor", unit.floor ? `${unit.floor}${unit.floor === 1 ? "st" : unit.floor === 2 ? "nd" : unit.floor === 3 ? "rd" : "th"} Floor` : "—"],
    ["Total Price", formatInr(totalCost(unit.pricing))],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Selected Unit Details</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div className="grid grid-cols-2 gap-y-2">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-medium">{value}</span>
            </div>
          ))}
        </div>
        <div
          className={
            isAvailable
              ? "flex items-center gap-2 rounded-md bg-badge-create/10 px-3 py-2 text-badge-create"
              : "flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-destructive"
          }
        >
          {isAvailable ? <CheckCircle2 aria-hidden className="size-4 shrink-0" /> : <XCircle aria-hidden className="size-4 shrink-0" />}
          <span className="text-xs font-medium">
            {isAvailable ? "Great choice! This unit is available." : "This unit isn't available — pick another one."}
          </span>
        </div>
        <Link to={`/portal/units/${unit.id}`} className="text-xs text-primary hover:underline">
          View Unit Details →
        </Link>
      </CardContent>
    </Card>
  );
}
