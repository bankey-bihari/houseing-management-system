# Ground Floor Parking Slot Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an optional parking-slot add-on to the Module 07 citizen application wizard — selectable at Select Property, priced and paid alongside the unit's booking amount, and visible on every subsequent step (Applicant Details, Review, Payment, Booking Confirmed) only when selected.

**Architecture:** A new `ParkingSlot` domain entity (own fixtures/gateway in module 04, mirroring how `Unit` is modeled) is selected via a new `ParkingSlotPicker` component on Select Property and persisted as `Application.parkingSlotIds`. A shared hook (`useApplicationParkingSlots`) resolves those ids to records + a total, wired into the already-shared `BookingWizardLayout`/`BookingSummaryCard` so every downstream step gets the line item for free. Payment folds the parking total into the existing booking-amount due (no new payment head); the paid slot ids are snapshotted onto `Booking` so confirmation screens can show them without depending on the live `Application`.

**Tech Stack:** React 19, TypeScript, TanStack Query, Tailwind v4 (semantic tokens only), no test runner in this repo (verify via `npx tsc -b --noEmit`, and a final manual dev-server check).

## Global Constraints

- No hardcoded colors — semantic Tailwind tokens only (`bg-primary`, `text-muted-foreground`, `border-badge-create/50`, etc.), per `CLAUDE.md`.
- Derived totals are pure functions in `src/domain/calculations.ts`, never stored fields, per `docs/08-DATA-MODEL-OVERVIEW.md` §4 (see the file's own header comment).
- 20 parking slots per pool (`P-01`..`P-20`), flat price per slot — no covered/open tiering.
- Villa projects get one project-wide pool (`tower: undefined`); tower/flat projects get one pool per tower.
- Parking rides the same "Pay Now" action as the unit's booking amount — no second due, no new `PaymentDue.head` value.
- This repo has no test framework (`package.json` scripts: `dev`, `build`, `lint`, `preview` only) — every task's verification step is `npx tsc -b --noEmit` (or the full `npm run build`), not a test suite.

---

### Task 1: Domain types

**Files:**
- Modify: `src/domain/types.ts`

**Interfaces:**
- Produces: `ParkingSlot`, `ParkingSlotStatus` types; `Application.parkingSlotIds?: string[]`; `Booking.parkingSlotIds?: string[]`.

- [ ] **Step 1: Add `ParkingSlot`/`ParkingSlotStatus` near `Unit`**

Insert directly after the `Unit` interface (after line 450, before the F04-005 comment block at line 452):

```ts
export type ParkingSlotStatus = "available" | "booked";

/**
 * Ground-floor parking add-on — a standalone pool, not a `Unit` variant
 * (no bedrooms/pricing-breakdown shape applies). One pool per tower for
 * flat projects; `tower` is undefined for villa projects, which have no
 * `Unit.tower` to group by, giving them one project-wide pool instead.
 */
export interface ParkingSlot {
  id: string;
  projectId: string;
  tower?: string;
  slotNo: string; // "P-01".."P-20"
  price: number;
  status: ParkingSlotStatus;
}
```

- [ ] **Step 2: Add `Application.parkingSlotIds`**

In the `Application` interface (line 532), add the new optional field right after `financingMode` (line 546):

```ts
  /** Step 1's Regular vs Home Loan choice — the loan itself is Module 11's concern. */
  financingMode?: "regular" | "home-loan";
  /** F07-002 — optional ground-floor parking slots picked alongside the unit; empty/absent means no parking was selected. */
  parkingSlotIds?: string[];
```

- [ ] **Step 3: Add `Booking.parkingSlotIds`**

In the `Booking` interface (line 559-567), add one field:

```ts
export interface Booking {
  id: string;
  applicationId: string;
  unitId: string;
  citizenId: string;
  bookingDate: string;
  balanceDuePeriodDays: number; // default 90 — F07-004
  status: "pending-payment" | "confirmed" | "cancelled";
  /** Snapshot of the parking slots paid for at booking time — mirrors how `bookingAmount` gets frozen into `PaymentDue` rather than re-derived from `Application` later. */
  parkingSlotIds?: string[];
}
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no new errors (existing code doesn't reference these fields yet, so nothing should break).

- [ ] **Step 5: Commit**

```bash
git add src/domain/types.ts
git commit -m "feat: add ParkingSlot type and parking fields on Application/Booking"
```

---

### Task 2: Derived total calculation

**Files:**
- Modify: `src/domain/calculations.ts`

**Interfaces:**
- Consumes: `ParkingSlot` from Task 1.
- Produces: `parkingSlotsTotal(slots: ParkingSlot[]): number`.

- [ ] **Step 1: Import `ParkingSlot` and add the function**

Change the import on line 7:

```ts
import type { Unit, Booking, PaymentDue, Post, Citizen, SaleDeed, RegistrationRecord, NocRequest, ParkingSlot } from "./types";
```

Add near `pricePerSqft` (after line 21):

```ts
export function parkingSlotsTotal(slots: ParkingSlot[]): number {
  return slots.reduce((sum, slot) => sum + slot.price, 0);
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/domain/calculations.ts
git commit -m "feat: add parkingSlotsTotal derived calculation"
```

---

### Task 3: Parking slot fixtures

**Files:**
- Modify: `src/modules/04-flats-villas-inventory-status/mocks/fixtures.ts`

**Interfaces:**
- Consumes: `ParkingSlot` from Task 1.
- Produces: `PARKING_SLOTS: ParkingSlot[]` (exported array, seeded by Task 4's gateway).

- [ ] **Step 1: Import `ParkingSlot` and add the generator**

Change the import on line 2:

```ts
import type { ParkingSlot, Unit, UnitChangeRequest, UnitDocument, UnitLayout, UnitStatus } from "@/domain/types";
```

Add after `generateFlatUnits` (after line 142, before `const FLAT_UNITS: Unit[] = [...]` at line 144):

```ts
/**
 * 20-slot ground-floor parking pool. One pool per tower for flat projects
 * (`tower` set); one project-wide pool for villa projects (`tower`
 * undefined, since `Unit.tower` doesn't exist there either). Every 6th slot
 * starts pre-booked for realism, matching how unit fixtures vary status.
 */
const PARKING_SLOT_PRICE = 150_000;

function generateParkingSlots(projectId: string, tower: string | undefined, count = 20): ParkingSlot[] {
  const slots: ParkingSlot[] = [];
  for (let n = 1; n <= count; n++) {
    slots.push({
      id: `PARK-${projectId}-${tower ?? "V"}-${String(n).padStart(2, "0")}`,
      projectId,
      tower,
      slotNo: `P-${String(n).padStart(2, "0")}`,
      price: PARKING_SLOT_PRICE,
      status: n % 6 === 0 ? "booked" : "available",
    });
  }
  return slots;
}
```

- [ ] **Step 2: Export `PARKING_SLOTS`**

Add after `export const UNITS: Unit[] = [...FLAT_UNITS, ...VILLA_UNITS];` (line 219):

```ts
export const PARKING_SLOTS: ParkingSlot[] = [
  ...generateParkingSlots("PRJ-0001", "A"),
  ...generateParkingSlots("PRJ-0001", "B"),
  ...generateParkingSlots("PRJ-0002", undefined),
];
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/modules/04-flats-villas-inventory-status/mocks/fixtures.ts
git commit -m "feat: generate 20-slot parking pools per tower/villa project"
```

---

### Task 4: Parking gateway

**Files:**
- Modify: `src/modules/04-flats-villas-inventory-status/mocks/gateway.ts`

**Interfaces:**
- Consumes: `PARKING_SLOTS` from Task 3.
- Produces: `parkingGateway.getParkingSlotsByGroup(projectId, tower?): Promise<ParkingSlot[]>`, `parkingGateway.getParkingSlotsByIds(ids: string[]): Promise<ParkingSlot[]>`.

- [ ] **Step 1: Import and seed**

Change the type import on line 3-10 to add `ParkingSlot`:

```ts
import type {
  ParkingSlot,
  Unit,
  UnitChangeRequest,
  UnitDocument,
  UnitDocumentType,
  UnitStatus,
  UnitStatusOverrideEntry,
} from "@/domain/types";
```

Change line 11 and add a seed call after line 14:

```ts
import { PARKING_SLOTS, UNITS, UNIT_CHANGE_REQUESTS } from "./fixtures";

db.table<Unit>("units").seed(UNITS);
db.table<UnitChangeRequest>("unitChangeRequests").seed(UNIT_CHANGE_REQUESTS);
db.table<ParkingSlot>("parkingSlots").seed(PARKING_SLOTS);
```

- [ ] **Step 2: Add `parkingGateway`**

Add at the end of the file (after `changeRequestsGateway`'s closing `};` on line 365):

```ts

export const parkingGateway = {
  /** F07-002's Select Property picker — the pool for a unit's tower (or the project-wide pool when `tower` is undefined, i.e. villas). */
  async getParkingSlotsByGroup(projectId: string, tower?: string): Promise<ParkingSlot[]> {
    await delay(LATENCY.read);
    return db
      .table<ParkingSlot>("parkingSlots")
      .list()
      .filter((s) => s.projectId === projectId && s.tower === tower);
  },
  /** Resolves a stored `Application.parkingSlotIds`/`Booking.parkingSlotIds` array back to full records. */
  async getParkingSlotsByIds(ids: string[]): Promise<ParkingSlot[]> {
    await delay(LATENCY.read);
    if (ids.length === 0) return [];
    const table = db.table<ParkingSlot>("parkingSlots");
    return ids.map((id) => table.get(id)).filter((slot): slot is ParkingSlot => !!slot);
  },
};
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/modules/04-flats-villas-inventory-status/mocks/gateway.ts
git commit -m "feat: add parkingGateway for slot lookup by group and by id"
```

---

### Task 5: `ParkingSlotPicker` component

**Files:**
- Create: `src/modules/07-application-first-come-booking/components/ParkingSlotPicker.tsx`

**Interfaces:**
- Consumes: `parkingGateway.getParkingSlotsByGroup` (Task 4), `parkingSlotsTotal` (Task 2), `formatRupees` (`@/shared/lib/format`).
- Produces: `ParkingSlotPicker({ projectId, tower, selectedSlotIds, onToggleSlot })` — a self-contained collapsible slot grid, consumed by Task 7.

- [ ] **Step 1: Write the component**

```tsx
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
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors (component isn't imported anywhere yet, but must compile standalone).

- [ ] **Step 3: Commit**

```bash
git add src/modules/07-application-first-come-booking/components/ParkingSlotPicker.tsx
git commit -m "feat: add ParkingSlotPicker component"
```

---

### Task 6: `useApplicationParkingSlots` hook

**Files:**
- Create: `src/modules/07-application-first-come-booking/hooks/useApplicationParkingSlots.ts`

**Interfaces:**
- Consumes: `applicationsGateway.get` (`../mocks/gateway`), `parkingGateway.getParkingSlotsByIds` (Task 4), `parkingSlotsTotal` (Task 2).
- Produces: `useApplicationParkingSlots(applicationId?: string): { parkingSlots: ParkingSlot[]; parkingTotal: number; isLoading: boolean }` — consumed by Task 8's `BookingWizardLayout`.

- [ ] **Step 1: Write the hook**

```ts
import { useQuery } from "@tanstack/react-query";
import { applicationsGateway } from "../mocks/gateway";
import { parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
import type { ParkingSlot } from "@/domain/types";

/**
 * Single source of truth for turning a stored `Application.parkingSlotIds`
 * into full records + a total. Used by every step that only needs to
 * *display* parking (as opposed to Select Property, which picks it).
 */
export function useApplicationParkingSlots(applicationId?: string): {
  parkingSlots: ParkingSlot[];
  parkingTotal: number;
  isLoading: boolean;
} {
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", applicationId],
    queryFn: () => applicationsGateway.get(applicationId!),
    enabled: !!applicationId,
  });

  const parkingSlotIds = application?.parkingSlotIds ?? [];

  const { data: parkingSlots, isLoading: loadingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", parkingSlotIds],
    queryFn: () => parkingGateway.getParkingSlotsByIds(parkingSlotIds),
    enabled: parkingSlotIds.length > 0,
  });

  return {
    parkingSlots: parkingSlots ?? [],
    parkingTotal: parkingSlotsTotal(parkingSlots ?? []),
    isLoading: loadingApplication || loadingSlots,
  };
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/modules/07-application-first-come-booking/hooks/useApplicationParkingSlots.ts
git commit -m "feat: add useApplicationParkingSlots hook"
```

---

### Task 7: Wire the picker into Select Property

**Files:**
- Modify: `src/modules/07-application-first-come-booking/screens/SelectPropertyStep.tsx`

**Interfaces:**
- Consumes: `ParkingSlotPicker` (Task 5).
- Produces: `Application.parkingSlotIds` gets persisted on Continue — consumed downstream by Task 6's hook.

- [ ] **Step 1: Import the picker**

Add to the imports (after line 22, `import { SelectedUnitPanel } from "../components/SelectedUnitPanel";`):

```ts
import { ParkingSlotPicker } from "../components/ParkingSlotPicker";
```

- [ ] **Step 2: Add selection state**

Change line 43-45:

```ts
  const [selectedUnitId, setSelectedUnitId] = useState<string | undefined>(preselectedUnitId);
  const [financingMode, setFinancingMode] = useState<"regular" | "home-loan">("regular");
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [isContinuing, setIsContinuing] = useState(false);
```

- [ ] **Step 3: Persist on Continue**

Change `handleContinue` (lines 86-92):

```ts
  async function handleContinue() {
    if (!selectedUnit || !identity.citizenId) return;
    setIsContinuing(true);
    const draft = await applicationsGateway.getOrCreateDraft(identity.citizenId, selectedUnit.id);
    await applicationsGateway.update(draft.id, { financingMode, parkingSlotIds: selectedSlotIds });
    navigate(`/portal/applications/new/${selectedUnit.id}/applicant-details`);
  }
```

- [ ] **Step 4: Render the picker**

Add a new card right after the "2. Select Booking Type" `Card` (after its closing `</Card>` on line 148, before the closing `</div>` on line 149):

```tsx
          </Card>

          {selectedUnit ? (
            <ParkingSlotPicker
              projectId={project.id}
              tower={selectedUnit.tower}
              selectedSlotIds={selectedSlotIds}
              onToggleSlot={(slotId) =>
                setSelectedSlotIds((prev) =>
                  prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
                )
              }
            />
          ) : null}
        </div>
```

- [ ] **Step 5: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 6: Manual check**

Run: `npm run dev`, open `/portal/applications/new/PRJ-0001/select-property?unit=UNIT-A206` (or `PRJ-0002` for a villa unit), select a unit, click "Select slots", verify the 20-slot grid renders, booked slots (every 6th) are disabled, clicking an available slot highlights it and updates the subtotal, clicking it again deselects it.

- [ ] **Step 7: Commit**

```bash
git add src/modules/07-application-first-come-booking/screens/SelectPropertyStep.tsx
git commit -m "feat: wire ParkingSlotPicker into Select Property step"
```

---

### Task 8: Show parking in the shared sidebar (Applicant Details, Review, Payment, Booking Confirmed)

**Files:**
- Modify: `src/modules/07-application-first-come-booking/components/BookingSummaryCard.tsx`
- Modify: `src/modules/07-application-first-come-booking/components/BookingWizardLayout.tsx`
- Modify: `src/modules/07-application-first-come-booking/screens/ApplicantDetailsStep.tsx`
- Modify: `src/modules/07-application-first-come-booking/screens/ReviewStep.tsx`
- Modify: `src/modules/07-application-first-come-booking/screens/PaymentStep.tsx`
- Modify: `src/modules/07-application-first-come-booking/screens/BookingConfirmedStep.tsx`

**Interfaces:**
- Consumes: `useApplicationParkingSlots` (Task 6), `parkingSlotsTotal`/`totalCost` (`@/domain/calculations`).
- Produces: `BookingSummaryCard` gains prop `parkingSlots?: ParkingSlot[]`; `BookingWizardLayout` gains prop `applicationId?: string`.

- [ ] **Step 1: `BookingSummaryCard` — accept and render parking**

Replace the whole file:

```tsx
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
```

- [ ] **Step 2: `BookingWizardLayout` — resolve and pass parking**

Replace the whole file:

```tsx
import type { ReactNode } from "react";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import type { Project, Unit } from "@/domain/types";
import { BookingStepper } from "./BookingStepper";
import { SelectedUnitBanner } from "./SelectedUnitBanner";
import { BookingSummaryCard } from "./BookingSummaryCard";
import { NeedHelpCard } from "./NeedHelpCard";
import { useApplicationParkingSlots } from "../hooks/useApplicationParkingSlots";

/** Shared chrome for every step of the "Book Your Home" wizard (F07-001). */
export function BookingWizardLayout({
  currentStep,
  unit,
  project,
  applicationId,
  children,
}: {
  currentStep: number;
  unit: Unit;
  project?: Project;
  applicationId?: string;
  children: ReactNode;
}) {
  const { parkingSlots } = useApplicationParkingSlots(applicationId);

  return (
    <PageContainer>
      <PageHeader title="Book Your Home" description="Follow the steps below to book your preferred property." />
      <BookingStepper currentStep={currentStep} />
      <SelectedUnitBanner
        unit={unit}
        project={project}
        changeHref={`/portal/applications/new/${unit.projectId}/select-property?unit=${unit.id}`}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">{children}</div>
        <div className="flex flex-col gap-6">
          <BookingSummaryCard unit={unit} project={project} parkingSlots={parkingSlots} />
          <NeedHelpCard />
        </div>
      </div>
    </PageContainer>
  );
}
```

- [ ] **Step 3: Pass `applicationId` from each of the 4 call sites**

`ApplicantDetailsStep.tsx` line 236 — change:

```tsx
  <BookingWizardLayout currentStep={2} unit={unit} project={project} applicationId={application.id}>
```

`ReviewStep.tsx` line 119 — change:

```tsx
    <BookingWizardLayout currentStep={3} unit={unit} project={project} applicationId={application.id}>
```

`PaymentStep.tsx` line 136 — change:

```tsx
    <BookingWizardLayout currentStep={4} unit={unit} project={project} applicationId={application.id}>
```

`BookingConfirmedStep.tsx` line 89 — change:

```tsx
    <BookingWizardLayout currentStep={5} unit={unit} project={project} applicationId={application.id}>
```

(All four already destructure/guard `application` before this line — see each file's loading guard a few lines above — so `application.id` is safe to read here.)

- [ ] **Step 4: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 5: Manual check**

Run: `npm run dev`. From Select Property, pick a unit, select 1-2 parking slots, click Continue through to Applicant Details — confirm the right-rail "Booking Summary" now shows a "Parking (n slots)" line and the total includes it. Go back to a unit with no parking selected and confirm the row is absent.

- [ ] **Step 6: Commit**

```bash
git add src/modules/07-application-first-come-booking/components/BookingSummaryCard.tsx \
        src/modules/07-application-first-come-booking/components/BookingWizardLayout.tsx \
        src/modules/07-application-first-come-booking/screens/ApplicantDetailsStep.tsx \
        src/modules/07-application-first-come-booking/screens/ReviewStep.tsx \
        src/modules/07-application-first-come-booking/screens/PaymentStep.tsx \
        src/modules/07-application-first-come-booking/screens/BookingConfirmedStep.tsx
git commit -m "feat: show parking line in the shared booking summary sidebar"
```

---

### Task 9: Fold parking into payment

**Files:**
- Modify: `src/modules/07-application-first-come-booking/screens/PaymentStep.tsx`
- Modify: `src/modules/07-application-first-come-booking/mocks/gateway.ts`

**Interfaces:**
- Consumes: `useApplicationParkingSlots` (Task 6).
- Produces: `bookingsGateway.createWithPayment` gains param `parkingSlotIds?: string[]`; `Booking.parkingSlotIds` gets populated at payment time.

- [ ] **Step 1: `gateway.ts` — accept and store `parkingSlotIds`**

Change `createWithPayment`'s params type (lines 253-261):

```ts
  async createWithPayment(params: {
    applicationId: string;
    unitId: string;
    citizenId: string;
    bookingAmount: number;
    method: "full" | "half" | "bank-loan";
    bankName?: string;
    loanAmount?: number;
    parkingSlotIds?: string[];
  }): Promise<{ booking: Booking; due: PaymentDue; attempt: PaymentAttempt }> {
```

Change the `booking` insert (lines 268-276) to store it:

```ts
    const booking = db.table<Booking>("bookings").insert({
      id: newBookingId(),
      applicationId: params.applicationId,
      unitId: params.unitId,
      citizenId: params.citizenId,
      bookingDate: now,
      balanceDuePeriodDays,
      status: "confirmed",
      parkingSlotIds: params.parkingSlotIds,
    });
```

(`params.bookingAmount` is unchanged here — the caller in `PaymentStep` is now responsible for passing the *combined* unit+parking figure, per Step 2 below, so `PaymentDue.totalPayable`/`paidAmount` absorb parking automatically with no further change in this file.)

- [ ] **Step 2: `PaymentStep.tsx` — combine the amount and pass slot ids**

Add the hook import (after line 23, `import { BookingWizardLayout } from "../components/BookingWizardLayout";`):

```ts
import { useApplicationParkingSlots } from "../hooks/useApplicationParkingSlots";
```

Add the hook call right after the `existingBooking` query (after line 59, before the `useEffect` at line 61):

```ts
  const { parkingSlots, parkingTotal } = useApplicationParkingSlots(application?.id);
```

Change the combined-amount math (lines 130-132):

```ts
  const unitBookingAmount = unit.pricing.bookingAmount;
  const bookingAmount = unitBookingAmount + parkingTotal;
  const amountPayableNow = isHomeLoan ? bookingAmount : plan === "half" ? Math.round(bookingAmount / 2) : bookingAmount;
  const remaining = bookingAmount - amountPayableNow;
```

Change the mutation's `createWithPayment` call (lines 84-92) to pass the combined amount and the slot ids:

```ts
      return bookingsGateway.createWithPayment({
        applicationId: application!.id,
        unitId: unit!.id,
        citizenId: identity.citizenId!,
        bookingAmount,
        method,
        bankName: isHomeLoan ? bankName || undefined : undefined,
        loanAmount: isHomeLoan ? loanAmount : undefined,
        parkingSlotIds: application!.parkingSlotIds,
      });
```

Add a parking line to the "Payment Summary" card — change lines 215-219:

```tsx
          <CardContent className="flex flex-col gap-2 font-tabular text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Unit Booking Amount</span>
              <span>{formatRupees(unitBookingAmount)}</span>
            </div>
            {parkingSlots.length > 0 ? (
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Parking ({parkingSlots.length} slot{parkingSlots.length > 1 ? "s" : ""})
                </span>
                <span>{formatRupees(parkingTotal)}</span>
              </div>
            ) : null}
```

(The rest of the card — "Payable now"/"Remaining" — is unchanged; it already reads the now-combined `bookingAmount`/`amountPayableNow`/`remaining` locals.)

- [ ] **Step 3: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual check**

Run: `npm run dev`, walk a unit + 2 parking slots through to Payment. Confirm "Unit Booking Amount" and "Parking (2 slots)" both show, and "Payable now" (full plan) equals their sum. Complete the payment and confirm it succeeds.

- [ ] **Step 5: Commit**

```bash
git add src/modules/07-application-first-come-booking/screens/PaymentStep.tsx \
        src/modules/07-application-first-come-booking/mocks/gateway.ts
git commit -m "feat: fold parking total into the unit's booking-amount payment"
```

---

### Task 10: Show parking on Booking Confirmed

**Files:**
- Modify: `src/modules/07-application-first-come-booking/screens/BookingConfirmedStep.tsx`

**Interfaces:**
- Consumes: `parkingGateway.getParkingSlotsByIds` (Task 4), `parkingSlotsTotal` (Task 2).

- [ ] **Step 1: Fetch the booked slots**

Add imports (after line 20, `import { BookingWizardLayout } from "../components/BookingWizardLayout";`):

```ts
import { parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
```

Add a query after the `record` query (after line 54, before the `useEffect` at line 56) — resolving from the frozen `Booking` snapshot, not the live `Application`, since that's what was actually paid for:

```ts
  const { data: parkingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", record?.booking.parkingSlotIds ?? []],
    queryFn: () => parkingGateway.getParkingSlotsByIds(record!.booking.parkingSlotIds!),
    enabled: !!record?.booking.parkingSlotIds?.length,
  });
```

- [ ] **Step 2: Render the line**

Add a row in the `dl` (lines 109-132), right before the "Amount Paid" row:

```tsx
            {parkingSlots && parkingSlots.length > 0 ? (
              <>
                <dt className="text-muted-foreground">Parking</dt>
                <dd className="text-right font-medium">
                  {parkingSlots.map((s) => s.slotNo).join(", ")} ({formatRupees(parkingSlotsTotal(parkingSlots))})
                </dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Amount Paid</dt>
            <dd className="font-tabular text-right font-medium">{formatRupees(due.paidAmount)}</dd>
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual check**

Run: `npm run dev`, complete a booking with parking selected end-to-end. Confirm the "Parking" row appears on the confirmation screen listing the slot numbers.

- [ ] **Step 5: Commit**

```bash
git add src/modules/07-application-first-come-booking/screens/BookingConfirmedStep.tsx
git commit -m "feat: show parking slots on the Booking Confirmed step"
```

---

### Task 11: Show parking on the officer-facing confirmation receipt

**Files:**
- Modify: `src/modules/07-application-first-come-booking/screens/BookingConfirmationReceipt.tsx`

**Interfaces:**
- Consumes: `parkingGateway.getParkingSlotsByIds` (Task 4), `parkingSlotsTotal` (Task 2).

- [ ] **Step 1: Fetch the booked slots**

Add imports (after line 30, `import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";`) — note `parkingGateway` comes from the same module file:

```ts
import { unitsGateway, parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
```

(Remove the now-duplicate standalone `unitsGateway` import line 30 — merge into the single import above.)

Add a query after the `doc` query (after line 62, before `invalidateDoc` at line 64):

```ts
  const { data: parkingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", record?.booking.parkingSlotIds ?? []],
    queryFn: () => parkingGateway.getParkingSlotsByIds(record!.booking.parkingSlotIds!),
    enabled: !!record?.booking.parkingSlotIds?.length,
  });
```

- [ ] **Step 2: Render the line**

Add a row to the first `dl` (lines 159-176), right after "Booking Amount Paid":

```tsx
              <dt className="text-muted-foreground">Booking Amount Paid</dt>
              <dd className="font-tabular font-medium">{formatRupees(due.paidAmount)}</dd>
              {parkingSlots && parkingSlots.length > 0 ? (
                <>
                  <dt className="text-muted-foreground">Parking</dt>
                  <dd className="font-medium">
                    {parkingSlots.map((s) => s.slotNo).join(", ")} ({formatRupees(parkingSlotsTotal(parkingSlots))})
                  </dd>
                </>
              ) : null}
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 4: Manual check**

Run: `npm run dev`, from a citizen booking made with parking, switch to an officer identity and open that booking's confirmation receipt (`/portal/.../bookings/:bookingId/confirmation`). Confirm the "Parking" row appears.

- [ ] **Step 5: Commit**

```bash
git add src/modules/07-application-first-come-booking/screens/BookingConfirmationReceipt.tsx
git commit -m "feat: show parking slots on the officer-facing confirmation receipt"
```

---

### Task 12: Full-flow verification

**Files:** none (verification only)

- [ ] **Step 1: Full typecheck + build**

Run: `npm run build`
Expected: `tsc -b && vite build` succeeds with no errors.

- [ ] **Step 2: End-to-end manual walkthrough**

Run: `npm run dev`. As the Citizen identity:
1. Open a tower unit's Select Property (e.g. `/portal/applications/new/PRJ-0001/select-property?unit=UNIT-A206`), select it, expand parking, pick 2 slots, continue.
2. Open a villa unit's Select Property (e.g. `/portal/applications/new/PRJ-0002/select-property`), select a villa, confirm the parking panel still renders (project-wide pool) and works the same way.
3. For the tower unit, walk Applicant Details → Review → Payment → Booking Confirmed, confirming the parking line/total is visible and consistent at every step, and the amount charged at Payment equals unit booking amount + parking total.
4. Repeat Select Property → Continue once *without* selecting any parking slot, and confirm no parking row appears anywhere downstream for that application.
5. As an officer identity, open the resulting booking's confirmation receipt and confirm the parking row matches what was paid.

- [ ] **Step 3: Commit** (only if step 1/2 surfaced fixes)

```bash
git add -A
git commit -m "fix: address issues found in end-to-end parking flow verification"
```
