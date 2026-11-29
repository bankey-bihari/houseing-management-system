# Design — Post-Publish Unit Change Request (F04-005, scoped)

**Spec:** `modules/04-flats-villas-inventory-status/features/F04-005-post-publish-unit-change-approval.md`
**Screens.md entry:** #8 "Post-Publish Change Request" (Create/Edit) — screen #9 "Change Approval Worklist" is a separate, later screen and is explicitly out of scope for this pass.

## Scope

This pass builds only the propose-a-change screen: an officer viewing a published unit fills a form pre-populated with its current values, edits some fields, sees a before/after diff of just the edited fields, gives a reason, optionally attaches supporting documents, and submits. Submission creates a `pending` change-request record. It never mutates the live `Unit` record — approval/rejection and the resulting release of data is the Change Approval Worklist screen's job, built later.

## Entry point

`UnitRegister.tsx` gains an "Actions" column with a **Propose Change** link per row, shown only when the unit's project is published (`project.status === "published"`). This is the only navigation entry point added; no Unit Detail screen exists yet to link from instead.

## Route

`src/modules/04-flats-villas-inventory-status/routes.tsx`:
```ts
{ path: ":unitId/change-request", element: <UnitChangeRequest /> }
```

## Data model (`src/domain/types.ts`)

Added near the existing `Unit`/`UnitDocument` types:

```ts
export type UnitChangeRequestStatus = "pending" | "approved" | "rejected" | "sent-back";

export interface UnitChangeRequestHistoryEntry {
  id: string;
  action: string; // "Submitted" (only action this pass produces)
  actor: string;
  at: string;
  remarks?: string;
}

export interface UnitChangeRequest {
  id: string;
  unitId: string;
  requestedBy: string;
  requestedAt: string;
  reason: string;
  /** Only the fields the officer actually changed — both partials share the same key set. */
  before: Partial<Unit>;
  after: Partial<Unit>;
  supportingDocuments: UnitDocument[];
  status: UnitChangeRequestStatus;
  history: UnitChangeRequestHistoryEntry[];
}
```

Kept as its own table (`unitChangeRequests`), not nested on `Unit` — mirrors how `Application`/`Booking` are separate tables referencing `unitId` rather than arrays on `Unit`. This lets a future Change Approval Worklist screen list pending requests across all units the same way `ProjectApprovalWorklist` lists projects by status, without flattening per-unit arrays.

## Gateway (`src/modules/04-flats-villas-inventory-status/mocks/gateway.ts`)

New exported object alongside the existing `unitsGateway`, following the same `db.table<T>()` + `delay()` pattern:

```ts
export const changeRequestsGateway = {
  async listByUnit(unitId: string): Promise<UnitChangeRequest[]>;
  async propose(input: {
    unitId: string;
    requestedBy: string;
    reason: string;
    before: Partial<Unit>;
    after: Partial<Unit>;
    supportingDocuments: UnitDocument[];
  }): Promise<UnitChangeRequest>;
};
```

`propose()` inserts a new record with `status: "pending"` and a single `history` entry (`action: "Submitted"`). No fixtures are seeded — the table starts empty, same as `Project.history` before the first submit.

## Screen (`src/modules/04-flats-villas-inventory-status/screens/UnitChangeRequest.tsx`)

- **Access guard:** `usePermission("04")` — only badge `"F"` (Super Admin, Engineering Officer per the matrix) may propose; everyone else sees the standard "not available" `EmptyState`. (The feature spec names "Accounts Section" as an actor too, but `permissions.config.ts` gives Accounts Officer only `"V"` on module 04 — per `CLAUDE.md`, the matrix is authoritative and screens don't invent access beyond it.)
- **Load:** unit via `unitsGateway.get(unitId)`, its project via `projectsGateway.get(unit.projectId)`. If the unit doesn't exist → not-found `EmptyState` with a link back to Unit Register. If the project isn't `"published"` → an `EmptyState` explaining a change request only applies to a published unit.
- **Form** (React Hook Form + Zod), prefilled from the loaded unit, covering core details + pricing: property type/BHK, carpet/built-up area, facing, construction status, parking (`UnitLayout["parking"]`), amenities, and all six pricing fields. `unitNo`/`projectId` are read-only display, not part of the form. Neither `UnitCreateEdit` nor any other screen exposes `pricing` or `amenities` as editable fields today, so this screen is the first: amenities is a single comma-separated `Input`, split/trimmed into `string[]` on diff/submit; pricing fields are plain numeric `Input`s (rupees, not lakh/crore-compact, so the value round-trips exactly).
- **Diff panel:** recomputed on every change — for each form field, compares the current form value to the original unit value; only fields that differ render as a Before → After row, pricing amounts formatted with the existing `formatRupees` helper (`src/shared/lib/format.ts`). Empty diff → nothing to submit.
- **Reason:** required `Textarea`.
- **Supporting documents:** `FileUpload` (mock metadata only, per component's existing contract), mapped to `UnitDocument`-shaped entries (`documentType: "supporting-document"`) on submit.
- **Submit gating:** disabled while the diff is empty or reason is blank, or while the mutation is pending.
- **On submit:** `changeRequestsGateway.propose(...)`, `toast.success`, navigate back to `..` (Unit Register).
- **History card:** below the form, `changeRequestsGateway.listByUnit(unitId)` rendered read-only via the existing `Timeline` component (one step per request's latest history entry) — no approve/reject controls here.

## Explicitly out of scope this pass

- Change Approval Worklist screen (#9) — approve/reject/send-back, and applying an approved request's `after` values back onto the live `Unit`.
- A dedicated Unit Detail screen (#3) — not built yet; this feature does not add one.
- Full document/media management (#5) — supporting documents here are change-request evidence only, not the unit's general document library.
