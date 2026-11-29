# Design — Ground Floor Parking Slot Picker (F07-002 wizard, end-to-end)

**Module:** 07-application-first-come-booking
**Screens.md entry:** Select Property (existing screen — adds an optional sub-section) + existing Applicant Details / Review / Payment / Booking Confirmed screens (each gains a conditional parking line item)

## Scope

Adds an optional parking-slot add-on to the citizen application wizard. On Select Property, after picking a unit, the applicant can optionally expand a parking panel and select one or more slots from a 20-slot pool. From then on, if parking was selected, every subsequent wizard step (Applicant Details, Review, Payment, Booking Confirmed) shows the selected slots and their cost alongside the unit's own price — conditionally, only when the applicant opted in. Parking is paid together with the unit's booking amount in the same "Pay Now" action (no separate payment step).

Applies to **all** projects — both tower (flat) projects and villa projects. Flat price per slot, no covered/open tiering (YAGNI).

## Data model (`src/domain/types.ts`)

```ts
export type ParkingSlotStatus = "available" | "booked";

export interface ParkingSlot {
  id: string;
  projectId: string;
  /** Present for flat/tower projects (one pool per tower). Absent for villa
   *  projects, which have no Unit.tower — those get one project-wide pool. */
  tower?: string;
  slotNo: string; // "P-01".."P-20"
  price: number; // flat booking-amount style charge
  status: ParkingSlotStatus;
}
```

`Application` gains one new optional field, alongside `financingMode`:

```ts
parkingSlotIds?: string[];
```

`Booking` gains one new optional field — a snapshot taken at payment time, mirroring how `bookingAmount` gets frozen into `PaymentDue` rather than re-derived later:

```ts
parkingSlotIds?: string[];
```

## Fixtures (`src/modules/04-flats-villas-inventory-status/mocks/fixtures.ts`)

```ts
function generateParkingSlots(projectId: string, tower: string | undefined, count = 20): ParkingSlot[]
```

- 20 slots per pool (`slotNo` = `P-01`..`P-20`).
- One pool per tower for flat projects (called once per existing tower, same loop site as `generateFlatUnits`); one pool per villa project (`tower: undefined`), called once per villa project.
- ~15-20% pre-marked `status: "booked"` for realism, rest `"available"`.
- Flat `price` per slot (single constant per project, e.g. ₹150,000).
- Exported as `PARKING_SLOTS: ParkingSlot[]`.

## Gateway (`src/modules/04-flats-villas-inventory-status/mocks/gateway.ts`)

```ts
async getParkingSlotsByGroup(projectId: string, tower?: string): Promise<ParkingSlot[]>
async getParkingSlotsByIds(ids: string[]): Promise<ParkingSlot[]>
```

`getParkingSlotsByGroup` matches on `tower` exactly (including `undefined` for villa pools) — used by the picker. `getParkingSlotsByIds` resolves a stored `parkingSlotIds` array back to full records — used everywhere downstream (summary card, payment, confirmation) since those only have ids, not a tower to query by.

## Shared resolution hook (`src/modules/07-application-first-come-booking/hooks/useApplicationParkingSlots.ts`)

New hook, single source of truth for turning stored ids into records + a total, used by every step that needs to *display* parking (as opposed to Select Property, which needs to *pick* it):

```ts
function useApplicationParkingSlots(applicationId?: string): {
  parkingSlots: ParkingSlot[];
  parkingTotal: number;
  isLoading: boolean;
}
```

Internally: fetches the `Application` (TanStack Query), then `getParkingSlotsByIds(application.parkingSlotIds ?? [])`, then `parkingSlotsTotal(parkingSlots)`. Returns an empty array/zero total when nothing was selected — every consumer's "parking" UI is conditionally rendered only when `parkingSlots.length > 0`, satisfying "optional, only shown if selected."

## UI Component — the picker (`src/modules/07-application-first-come-booking/components/ParkingSlotPicker.tsx`)

New component, not a `FloorPlateGrid` variant (that grid's geometry is hardcoded for 8 slots/one core and can't scale/generalize to 20 numbered spots without a rewrite).

- Collapsible panel, "Add parking (optional)", collapsed by default. Rendered on **both** `TowerFloorPicker` path and `VillaUnitGrid` path in `SelectPropertyStep.tsx` (villas get a project-wide pool, towers get a per-tower pool — see gateway above).
- Expanding triggers `getParkingSlotsByGroup(projectId, selectedUnit.tower)` (tower may be `undefined` for villas — that's the villa pool).
- Plain CSS grid, `repeat(10, 1fr)`, 20 small square slot buttons: slot number + car icon.
- States (semantic tokens only): available (clickable, muted bg), booked (disabled, reduced opacity), selected (primary ring + checkmark, clickable to deselect).
- Legend row below grid (available/booked/selected swatches), local instance in the same visual language as `FloorPlateLegend`.
- Multi-select: click toggles a slot in/out of `selectedSlotIds: string[]`.
- Subtotal shown inline in the panel via `parkingSlotsTotal()` on the currently-selected (not-yet-persisted) slots.

## Integration — Select Property (`SelectPropertyStep.tsx`)

- New local state `selectedSlotIds: string[]`.
- `ParkingSlotPicker` rendered below the unit picker (tower or villa path), inert until a unit is selected.
- `handleContinue()`: existing `applicationsGateway.update(draft.id, { financingMode })` call also carries `parkingSlotIds: selectedSlotIds` in the same payload.

## Integration — Applicant Details, Review, Payment, Booking Confirmed

All four are already wrapped in `BookingWizardLayout`, which already renders `BookingSummaryCard` in its sidebar for every one of these steps — this is the single place a parking line needs to be added for it to appear consistently everywhere, per your requirement that it travel with the applicant through the whole wizard.

- `BookingWizardLayout`: calls `useApplicationParkingSlots(applicationId)`, passes `parkingSlots` down to `BookingSummaryCard`.
- `BookingSummaryCard`: new optional prop `parkingSlots?: ParkingSlot[]`. When non-empty, renders an extra row "Parking (n slots)" with `parkingSlotsTotal(parkingSlots)`, added into the displayed total. When empty/absent, sidebar looks exactly as it does today — nothing shown, confirming the "only if selected" requirement.
- `SelectPropertyStep` (step 1) calls the same hook directly (no `BookingWizardLayout` there yet, same pattern the step already uses for its own state).

### Payment specifics (`PaymentStep.tsx`, `mocks/gateway.ts`)

Parking is paid together with the unit's booking amount, in the same "Pay Now" action — no separate due, no separate payment attempt:

- `PaymentStep.tsx`: reads `parkingTotal` via the shared hook; the existing `bookingAmount` local (`unit.pricing.bookingAmount`) becomes `unit.pricing.bookingAmount + parkingTotal` before the existing full/half split math (`amountPayableNow`/`remaining` formulas unchanged otherwise). Payment Summary card shows the unit's booking amount and the parking subtotal as two lines, summing to the same figure that's actually split/charged.
- `createWithPayment` (`gateway.ts`) gains one new optional param, `parkingSlotIds?: string[]`, passed through from `PaymentStep`. It's stored onto the created `Booking` record (new field, see Data model) — `PaymentDue.totalPayable`/`paidAmount` already reflect the combined amount since `PaymentStep` passed the combined `bookingAmount` in; `PaymentDue.head` stays `"booking-amount"`, no new union member needed.

### Confirmation specifics (`BookingConfirmedStep.tsx`, `BookingConfirmationReceipt.tsx`)

Both currently show only `due.paidAmount`/`due.totalPayable` (a stored snapshot, not re-derived). Both resolve `booking.parkingSlotIds` via `getParkingSlotsByIds` (not the `useApplicationParkingSlots` hook, since by this point the source of truth is the frozen `Booking` snapshot, not the live `Application`) and, when non-empty, show a "Parking (n slots)" line beneath the existing Amount Paid/Balance rows — same conditional-only-if-selected treatment.

## Out of scope (this pass)

- No covered/open slot price tiering — flat price per slot.
- No parking-only booking flow (a unit must be selected first).
- No dedicated `PaymentDue.head === "parking"` row — parking rides the existing booking-amount due as a combined figure, per the "same Pay Now action" decision above.
