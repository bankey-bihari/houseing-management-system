import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Car, ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import type { ParkingSlot } from "@/domain/types";

type SlotVisualState = "available" | "booked" | "selected";

const SLOT_STATE_CLASSES: Record<SlotVisualState, string> = {
  available: "border-badge-create/50 bg-badge-create/10 hover:bg-badge-create/20",
  booked: "border-destructive/40 bg-destructive/10 cursor-not-allowed opacity-60",
  selected: "border-primary bg-primary text-primary-foreground shadow-sm",
};

const LEGEND: { state: SlotVisualState; label: string; dotClass: string }[] = [
  { state: "available", label: "Available", dotClass: "bg-badge-create" },
  { state: "booked", label: "Booked", dotClass: "bg-destructive" },
  { state: "selected", label: "Selected", dotClass: "bg-primary" },
];

function visualStateFor(slot: ParkingSlot, isSelected: boolean): SlotVisualState {
  if (slot.status === "booked") return "booked";
  return isSelected ? "selected" : "available";
}

/** F07-002 — optional ground-floor parking add-on, shown below the unit picker on Select Property. */
export function ParkingSlotPicker({
  projectId,
  tower,
  selectedSlotIds,
  onToggleSlot,
}: {
  projectId: string;
  tower?: string;
  selectedSlotIds: string[];
  onToggleSlot: (slotId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const { data: slots, isLoading } = useQuery({
    queryKey: ["parkingSlots", "byGroup", projectId, tower ?? "villa"],
    queryFn: () => parkingGateway.getParkingSlotsByGroup(projectId, tower),
    enabled: expanded,
  });

  const selectedSlots = (slots ?? []).filter((s) => selectedSlotIds.includes(s.id));
  const subtotal = parkingSlotsTotal(selectedSlots);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Add parking (optional)</CardTitle>
        <Button type="button" variant="outline" size="sm" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Hide" : "Select slots"}
          {expanded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </Button>
      </CardHeader>
      {expanded ? (
        <CardContent className="flex flex-col gap-4">
          {isLoading || !slots ? (
            <p className="text-sm text-muted-foreground">Loading parking slots…</p>
          ) : (
            <>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {slots.map((slot) => {
                  const isSelected = selectedSlotIds.includes(slot.id);
                  const state = visualStateFor(slot, isSelected);
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={slot.status === "booked"}
                      onClick={() => onToggleSlot(slot.id)}
                      className={`flex flex-col items-center gap-1 rounded-md border p-2 text-xs transition-colors ${SLOT_STATE_CLASSES[state]}`}
                    >
                      <Car aria-hidden className="size-4" />
                      {slot.slotNo}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                {LEGEND.map(({ state, label, dotClass }) => (
                  <span key={state} className="flex items-center gap-1.5">
                    <span className={`size-2.5 rounded-full ${dotClass}`} />
                    {label}
                  </span>
                ))}
              </div>

              {selectedSlots.length > 0 ? (
                <div className="rounded-md bg-accent p-3 text-sm">
                  <div className="flex justify-between font-medium">
                    <span>
                      {selectedSlots.length} slot{selectedSlots.length > 1 ? "s" : ""} selected
                    </span>
                    <span className="font-tabular text-primary">{formatRupees(subtotal)}</span>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </CardContent>
      ) : null}
    </Card>
  );
}
