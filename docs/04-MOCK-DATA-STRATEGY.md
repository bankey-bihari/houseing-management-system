# Mock Data Strategy — Fixtures, mockApi, and the Swap to Real

**Purpose:** Detail the fake-backend layer sketched in [`03-FRONTEND-ARCHITECTURE.md`](03-FRONTEND-ARCHITECTURE.md) §6: how fixtures are structured per entity, how the `mockApi` layer serves them with artificial latency, and exactly what changes — and, more importantly, what *doesn't* — when a real backend replaces it.

**Sources reconciled:**
- `docs/03-FRONTEND-ARCHITECTURE.md` §5 (`MODULE_ACCESS` config) and §6 (Mock API Pattern, MSW, `client.ts` boundary) — this doc goes one layer deeper into what lives behind that boundary
- Module feature specs' **Inputs / Outputs / Business Rules** sections — the authoritative source for each entity's fields, statuses, and cross-references (F04-004 unit lifecycle, F07-004 booking confirmation, F10-003 auto-cancellation, etc.)

---

## 1. Two Layers, Not One

Doc 03 established that MSW intercepts HTTP at the network layer behind a single `src/api/client.ts`. This doc splits "the mock" into two separate concerns so neither gets tangled with the other:

```
Fixtures (data)  →  mockApi (behavior)  →  transport (MSW handlers, dev-only)  →  component code
   JSON files         latency, errors,        REST-shaped wrapper for
   per entity          identity scoping,       realistic Network-tab
                        in-memory writes       demos / Storybook / e2e
```

- **Fixtures** are just data — static JSON, one file per entity, no logic.
- **`mockApi`** is the fake backend's *behavior* — reads/writes an in-memory store seeded from fixtures, adds artificial latency, simulates errors, and applies the same identity/ownership scoping a real backend would enforce. This is the layer that actually stands in for "the API."
- **MSW handlers** (doc 03 §6) are a thin, optional REST skin over `mockApi`, used only when something needs to see real network requests (e.g. Storybook, Cypress). They call the same `mockApi` functions rather than re-implementing logic — so there is exactly one place business behavior is faked, not two.

Module code never talks to fixtures or MSW directly — it talks to a **gateway interface**, and that's the seam where "real" gets swapped in later (§4).

## 2. Fixtures: JSON per Entity

### 2.1 Structure
One JSON file per entity, grouped under the module that owns it — mirroring `modules/0X-*` exactly, same as the mock handlers in doc 03:

```
src/mocks/fixtures/
  03-housing-project-management/
    projects.json
  04-flats-villas-inventory-status/
    units.json
  06-citizen-registration-portal/
    citizens.json
  07-application-first-come-booking/
    applications.json
    bookings.json
  08-online-payment-management/
    payments.json
  09-allotment-sale-deed-registration-possession/
    allotments.json
  10-cancellation-refund-auto-cancellation/
    cancellations.json
  11-bank-loan-noc-management/
    nocRequests.json
  index.ts                # barrel — imports every JSON file, exports one `fixtures` object
```

One entity = one file, even when a module owns several (e.g. Module 07 has both `applications.json` and `bookings.json`). This keeps each file small, diffable in review, and directly traceable to the feature spec that defines it (`applications.json` ↔ F07-001–003, `bookings.json` ↔ F07-004–006).

### 2.2 Conventions
- **Prefixed, stable IDs** so cross-entity references stay human-readable in fixtures and in the browser dev tools: `PRJ-0001` (project), `UNIT-1001` (unit), `CIT-3001` (citizen), `APP-20001` (application), `BKG-30001` (booking), `PAY-40001` (payment), `NOC-50001` (NOC request).
- **Foreign keys as plain ID strings**, not nested objects — a unit references its project by `projectId`, an application references its unit and citizen by `unitId`/`citizenId`. `mockApi` resolves relationships at read time (§3), the same way a real API would join across tables rather than ship pre-nested payloads.
- **Status fields use the exact vocabulary from the feature spec**, not invented values — e.g. unit status follows F04-004's lifecycle (`draft → available → booked → allotted → registered → possessed`, with `cancelled`/`refunded` branches), booking status follows F07-004 (`pending-payment → confirmed`, with a `balanceDueDate`).
- **Timestamps are ISO 8601**, and fixture dates are seeded relative to a fixed "demo today" rather than `Date.now()`, so a rule like F10-003's non-payment threshold produces the *same* auto-cancellation candidates every time the app boots — no flaky demos.

### 2.3 Example — three linked entities

```jsonc
// src/mocks/fixtures/03-housing-project-management/projects.json
[
  {
    "id": "PRJ-0001",
    "name": "Kaveri Nagar Phase II",
    "type": "Flats",
    "status": "published",
    "totalUnits": 240,
    "publishedAt": "2026-02-10T00:00:00Z"
  }
]
```

```jsonc
// src/mocks/fixtures/04-flats-villas-inventory-status/units.json
[
  {
    "id": "UNIT-1001",
    "projectId": "PRJ-0001",
    "unitNo": "A-204",
    "type": "2BHK",
    "status": "booked",
    "price": 4850000
  }
]
```

```jsonc
// src/mocks/fixtures/07-application-first-come-booking/bookings.json
[
  {
    "id": "BKG-30001",
    "applicationId": "APP-20001",
    "unitId": "UNIT-1001",
    "citizenId": "CIT-3001",
    "status": "confirmed",
    "bookingDate": "2026-06-01T10:00:00Z",
    "balanceDueDate": "2026-08-30T00:00:00Z"
  }
]
```

### 2.4 Barrel + scenarios
```ts
// src/mocks/fixtures/index.ts
import projects from "./03-housing-project-management/projects.json";
import units from "./04-flats-villas-inventory-status/units.json";
import bookings from "./07-application-first-come-booking/bookings.json";
// ...one import per entity file

export const fixtures = { projects, units, bookings /* ... */ } as const;
```

Some business rules only show up under specific data conditions (F10-003 auto-cancellation needs a booking past its due date; F07-005 concurrent-booking exclusivity needs two applicants racing for one unit). Rather than fork the whole fixture set, these live as **named scenario overlays**:

```
src/mocks/fixtures/scenarios/
  near-auto-cancellation.json     # one booking whose balanceDueDate is already past
  concurrent-booking-race.json    # two applications pointing at the same available unit
```

Selected via `VITE_MOCK_SCENARIO=near-auto-cancellation`, merged over the base fixtures at `mockApi` boot — the base dataset stays the "everything normal" happy path.

## 3. The `mockApi` Layer

### 3.1 In-memory store
Fixtures are seed data, not the live store — `mockApi` clones them once at startup so writes during a session (creating a booking, approving an NOC) don't mutate checked-in files, and a page refresh resets to a clean seed:

```ts
// src/mocks/mockApi/store.ts
import { fixtures } from "../fixtures";

export const store = structuredClone(fixtures);
```

### 3.2 Artificial latency
```ts
// src/mocks/mockApi/delay.ts
export async function delay(ms?: number) {
  const t = ms ?? 300 + Math.random() * 400;   // default: 300–700ms
  await new Promise((resolve) => setTimeout(resolve, t));
}

// Per-operation defaults — writes feel heavier than reads, matching real API expectations
export const LATENCY = { read: undefined, write: 600, report: 900 } as const;
```

A dev-only **network conditions** control (Fast / Normal / Slow / Flaky) surfaced in the identity switcher panel scales these multipliers globally, so every screen's loading/skeleton states can be demoed without writing one-off delays per feature.

### 3.3 Identity scoping and errors
`mockApi` enforces the same rules a real backend must, using the `MODULE_ACCESS` config from doc 03 §5 — so switching identities changes *data*, not just nav:

```ts
// src/mocks/mockApi/scope.ts
import { MODULE_ACCESS } from "@/identity/permissions.config";

export function assertAccess(moduleId: string, identity: Identity) {
  const badge = MODULE_ACCESS[moduleId][identity.kind === "post" ? identity.post : identity.kind];
  if (badge === "—") throw new ApiError("Forbidden", 403);
  return badge;
}

export function scopeToOwner<T extends { citizenId?: string }>(rows: T[], identity: Identity): T[] {
  return identity.kind === "citizen" ? rows.filter((r) => r.citizenId === identity.citizenId) : rows;
}
```

Optional error simulation (`withErrorRate(0.05)`) throws the same `ApiError` shape a live 500/404 would, so error boundaries and retry logic are exercised honestly rather than assumed to work.

### 3.4 A module's mock gateway
```ts
// src/mocks/mockApi/gateways/bookingsGateway.ts
import { store } from "../store";
import { delay, LATENCY } from "../delay";
import { assertAccess, scopeToOwner } from "../scope";
import type { BookingsGateway } from "@/modules/07-application-first-come-booking/api/bookingsGateway";

export const mockBookingsGateway: BookingsGateway = {
  async list(identity) {
    await delay(LATENCY.read);
    assertAccess("07", identity);
    return scopeToOwner(store.bookings, identity);
  },
  async get(id, identity) {
    await delay(LATENCY.read);
    assertAccess("07", identity);
    const booking = store.bookings.find((b) => b.id === id);
    if (!booking) throw new ApiError("Not found", 404);
    return booking;
  },
  async confirm(applicationId, identity) {
    await delay(LATENCY.write);
    const badge = assertAccess("07", identity);
    if (badge !== "F" && badge !== "C") throw new ApiError("Forbidden", 403);
    const booking = { id: nextId("BKG"), applicationId, status: "confirmed", /* F07-004 rules */ };
    store.bookings.push(booking);
    return booking;
  },
};
```

## 4. Swapping to the Real API

The seam is the **gateway interface**, defined once per module and implemented twice:

```ts
// src/modules/07-application-first-come-booking/api/bookingsGateway.ts
export interface BookingsGateway {
  list(identity: Identity): Promise<Booking[]>;
  get(id: string, identity: Identity): Promise<Booking>;
  confirm(applicationId: string, identity: Identity): Promise<Booking>;
}
```

```ts
// src/modules/07-application-first-come-booking/api/index.ts
import { mockBookingsGateway } from "@/mocks/mockApi/gateways/bookingsGateway";
import { httpBookingsGateway } from "./httpBookingsGateway";   // written when the real backend exists

export const bookingsGateway: BookingsGateway =
  import.meta.env.VITE_API_MODE === "live" ? httpBookingsGateway : mockBookingsGateway;
```

Page components and TanStack Query hooks import `bookingsGateway` only — never `mockApi` or fixtures directly. Bringing up the real backend means:

1. Write `httpBookingsGateway` (and its siblings) implementing the *same interface*, calling real endpoints.
2. Flip `VITE_API_MODE=live`.
3. Delete nothing yet — `mockApi` keeps working for local dev, demos, and any module whose real endpoint isn't ready, since the switch is per-build, not all-or-nothing once each gateway supports both.

Because latency, error shapes, and identity scoping already live in `mockApi` and mirror what the real API is expected to do, the swap changes *where data comes from*, never *how components ask for it or handle the answer*.

---

**Next doc:** `docs/05-DESIGN-SYSTEM.md` — colors, typography, spacing, and component tokens that keep all 15 modules visually consistent across both shells.
