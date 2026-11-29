import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { totalCost, parkingSlotsTotal } from "@/domain/calculations";
import type { ParkingSlot, Project, Unit } from "@/domain/types";

function formatInr(value: number): string {
  return `₹${value.toLocaleString("en-IN")}`;
}

/**
 * Sticky pricing sidebar carried across every step of the booking wizard
 * (F07-001) so the applicant never loses sight of what they're committing
 * to. Booking amount is read from the unit's stored pricing, not derived.
 * `parkingSlots` is only ever non-empty when the applicant opted into
 * parking on Select Property — the parking row is omitted entirely
 * otherwise, per F07-002's "optional" requirement.
 */
export function BookingSummaryCard({
  unit,
  project,
  parkingSlots = [],
}: {
  unit?: Unit;
  project?: Project;
  parkingSlots?: ParkingSlot[];
}) {
  if (!unit) {
    return (
      <Card className="lg:sticky lg:top-6">
        <CardHeader>
          <CardTitle>Booking Summary</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Select a unit to see its pricing here.
        </CardContent>
      </Card>
    );
  }

  const rows: [string, number][] = [
    ["Basic Cost", unit.pricing.basePrice],
    ["GST", unit.pricing.gst],
    ["Registration Charges", unit.pricing.registrationCharge],
    ["Maintenance Charges", unit.pricing.maintenanceCharge],
    ["Other Charges", unit.pricing.otherCharges],
  ];

  const parkingTotal = parkingSlotsTotal(parkingSlots);
  const grandTotal = totalCost(unit.pricing) + parkingTotal;

  return (
    <Card className="lg:sticky lg:top-6">
      <CardHeader>
        <CardTitle>Booking Summary</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Building2 aria-hidden className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-medium">{project?.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">
              Unit {unit.unitNo} · {unit.propertyType}
            </p>
          </div>
        </div>

        <Separator />

        <div className="flex flex-col gap-2 font-tabular">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <span className="text-muted-foreground">{label}</span>
              <span>{formatInr(value)}</span>
            </div>
          ))}
          {parkingSlots.length > 0 ? (
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Parking ({parkingSlots.length} slot{parkingSlots.length > 1 ? "s" : ""})
              </span>
              <span>{formatInr(parkingTotal)}</span>
            </div>
          ) : null}
        </div>

        <Separator />

        <div className="flex justify-between text-base font-semibold">
          <span>Total Price (All Inclusive)</span>
          <span className="font-tabular">{formatInr(grandTotal)}</span>
        </div>

        <div className="rounded-md bg-accent p-3">
          <div className="flex justify-between text-sm font-medium">
            <span>Booking Amount</span>
            <span className="font-tabular text-primary">{formatInr(unit.pricing.bookingAmount)}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">This amount will be adjusted in the total cost.</p>
        </div>
      </CardContent>
    </Card>
  );
}
