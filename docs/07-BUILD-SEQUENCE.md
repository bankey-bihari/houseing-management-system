# Build Sequence — Module Order for the Frontend Prototype

**Purpose:** The order modules get built in, and why. This is a build plan, not a feature-completeness plan — every module eventually needs its full flow (see [`06-SCREEN-FLOW-INDEX.md`](06-SCREEN-FLOW-INDEX.md)), but four modules are deliberately built to stub-depth only, because the matrix and the mock-data strategy both say they don't need more than that for a convincing demo.

**Sources reconciled:**
- `docs/01-ROLES-AND-POSTS-MATRIX.md` §4 — which modules carry real screens per identity vs. `F`-only/Super-Admin-only rows (the tell for "stub candidate")
- `docs/02-INFORMATION-ARCHITECTURE.md` — nav trees this build order needs to stop 404-ing, phase by phase
- `docs/04-MOCK-DATA-STRATEGY.md` — the fixture/gateway seam that is *why* citizen-facing modules can be built before the officer screens that would normally author their data
- `docs/06-SCREEN-FLOW-INDEX.md` — each module's flow diagram doubles as that module's build checklist

---

## Phase 0 — Foundation: Module 01 + Infrastructure

**Module 01 (User & Role Management)** goes first because it's not really "a module" from the frontend's point of view — it's the `IdentityProvider`, the `MODULE_ACCESS` config, and the role-switcher that every other module's nav (doc 02) and route guard (doc 03 §4–5) reads from. Nothing else can render its sidebar correctly until this exists, even as a stub.

Built alongside it, not as separate "modules" but as Phase 0 prerequisites:
- **Design system** (`docs/05-DESIGN-SYSTEM.md`) — tokens, shadcn primitives, `globals.css`. Every screen from Phase 1 onward imports from this.
- **Shell scaffolding** (`docs/03-FRONTEND-ARCHITECTURE.md` §3, §7) — `AppShell`, both shells' route trees, `IdentityProvider`.
- **Mock API + fixture scaffolding** (`docs/04-MOCK-DATA-STRATEGY.md`) — `mockApi`, `store.ts`, `delay.ts`, the fixture barrel. Empty at first, filled in as each module is built.

**Build first within Module 01:** F01-001 (Person–Post mapping) + F01-003 (Post–Role mapping) + F01-004 (Authentication/session, mocked) — enough to make identity-switching real. F01-002 (permission sets) is implicit in the `MODULE_ACCESS` config already written in doc 03. F01-005 (Citizen Credential Linkage), F01-006 (Login History), F01-007 (Segregation of Duties) can lag — nothing downstream blocks on them.

**Definition of done:** the role-switcher works; picking each of the 9 identities renders the correct nav tree (doc 02 §1–9) with correct F/C/A/V badges, even though every other module still 404s or shows an empty stub.

## Phase 1 — Citizen-Facing (Highest Demo Value)

```
06 → 07 → 08 → 09 → 11 → 10
```

This phase reconstructs the flagship [`00-end-to-end-citizen-journey.md`](flows/00-end-to-end-citizen-journey.md) diagram screen by screen, and it can happen **before** any officer-authoring module (03/04/05) exists — that's only possible because of the fixture/gateway split in doc 04: a citizen browsing "published" units in Phase 1 is reading seeded JSON fixtures, not officer-authored data. The officer screens that *create* that data arrive in Phase 2 and swap in behind the same gateway interface without touching Phase 1's components.

| Order | Module | Why here, not elsewhere | Build first |
|---|---|---|---|
| 1 | **06** Citizen Registration Portal | Every other citizen screen sits behind this shell (F06-004) and this identity (F06-001) — literally the entry point of the journey. | F06-001 (OTP registration) + F06-004 (shell/ownership) → then F06-003 (search) → F06-005 (downloads/tracking) |
| 2 | **07** Application & First-Come Booking | The core transactional loop; depends only on 06 + seeded unit fixtures. | F07-001 (online application) + F07-003 (verification/approval) → F07-004 (booking confirmation) → F07-005/006 |
| 3 | **08** Online Payment Management | A booking (07) must exist before there's a due to pay. | F08-001 (dues/ledger) + F08-002 (checkout) → F08-003 (receipts) → F08-004/005 |
| 4 | **09** Allotment, Sale Deed, Registration & Possession | Depends on 08's "fully paid" state. Longest module, but linear — no new architectural pattern beyond what 07/08 already established. | F09-001 (allotment letter) → F09-002 (draft deed) → F09-003 (offline registration) → F09-004 (possession) |
| 5 | **11** Bank Loan / NOC Management | A self-contained side-branch off an existing application — no dependency on 09 completing. Placed after the happy path is fully demoable, and *before* 10, because it's the simpler of the two remaining flows (one linear approval chain, no system-triggered entry point) — a good low-risk module to validate the Approver-toggle pattern (doc 02 §7) again before applying it to something more branchy. | F11-001 + F11-002 (request/scrutiny) → F11-003 (issuance) → F11-004 (reissue/withdraw) |
| 6 | **10** Cancellation, Refund & Auto-Cancellation | The most state-heavy citizen-adjacent flow: two entry points (voluntary citizen request *and* a `System`-triggered auto-cancellation, F10-003), a refund calculation, and an inventory-release handoff back into Module 04. Needs bookings/payments to already exist to have anything to cancel — naturally last. | F10-001 (voluntary request) + F10-002 (refund calc) → F10-003 (auto-cancellation, needs a simulated scheduler) → F10-004 (release/handoff) |

**Interim state (07):** F07-003's verification queue and Module 08's checkout screens aren't built yet, so Module 07's citizen wizard currently fast-tracks past both — Review's "Submit" moves the application straight to `approved`, and the wizard's own step 4/5 run F07-004's booking-amount payment and confirmation inline via a mock gateway co-located in Module 07 (see `modules/07-application-first-come-booking/mock-data.md`). This keeps the flagship journey demoable now; it should be replaced by a real verification gate and a handoff to Module 08's checkout once those are built in their proper order below.

**Definition of done:** the flagship end-to-end diagram can be clicked through live, in the Citizen Portal, entirely against mock data — registration through possession, plus both side-branches.

## Phase 2 — Officer/Back-Office Core

```
03 → 04 → 05 → 14
```

| Order | Module | Why here, not elsewhere | Build first |
|---|---|---|---|
| 1 | **03** Housing Project Management | Top of the content hierarchy — units (04) reference a project, so a project must exist structurally first. Building this now means real officer-authored projects start replacing Phase 1's project fixtures. | F03-001 (register) + F03-003 (publish/approval) → F03-002 (docs) → F03-004 (history) |
| 2 | **04** Flats/Villas Inventory & Status | Depends on 03 (`unit.projectId`). This is the module every Phase 1 citizen screen was reading fixtures *for* — replacing those fixtures with a real authoring UI here is what proves doc 03's "one design system, two shells" claim isn't just true in theory. | F04-001 (unit register) + F04-004 (status lifecycle) → F04-002 (pricing) → F04-003 (docs) → F04-005 (post-publish change) |
| 3 | **05** Housing Notification Management | Depends on 03/04 existing — a notification announces a project/unit. Before this, Phase 1's application flow just assumed notifications were "active" via fixture; now an officer action genuinely opens the booking window. | F05-001 (create/publish) → F05-003 (citizen visibility) → F05-002 (extend/modify/withdraw) |
| 4 | **14** Analytics Dashboards & Reports | Deliberately last in this phase — it's a read-only aggregation layer over everything Phases 1–2 produced. Built earlier, it would only ever show fixture data; built here, F14-001's KPI-to-register reconciliation requirement is honestly demoable for the first time. | F14-001 (shell/role-based views) → F14-002…005 (per-identity dashboards) → F14-006/007 (reports) → F14-008 (export) |

**Definition of done:** officer-authored data (real projects, units, notifications) flows through to the Citizen Portal built in Phase 1 with **zero changes to Phase 1's components** — only the gateway's data source changed (doc 04 §4). This is the checkpoint that validates the whole architecture, not just a feature-completeness milestone.

## Phase 3 — Low-UI / Stub Only

```
02, 12, 13, 15
```

These four share one trait in the matrix (doc 01 §4): no citizen-facing cell at all, and mostly `F`/Super-Admin-only or `System`-only rows elsewhere. They get **minimal screens, not full flows** — and Phases 1–2 don't wait on them, because the master data, notification dispatch, and integration calls they'd otherwise provide are already satisfied by seeded fixtures and `mockApi` behavior (doc 04) during Phases 1–2.

| Module | Why it's stub-only | What "stub" means here |
|---|---|---|
| **02** Master Data & System Configuration | Phases 1–2 already needed charge heads, document types, notification templates — satisfied by seeding them directly as fixtures, not by building this module's authoring UI first. | One generic masters list (search / activate / deactivate / export, F02-005) reused across every master type via a single `DataTable` config — not five bespoke screens per master. |
| **12** Notification Service | Every "citizen notified" node across all 15 flow diagrams is `mockApi` behavior already, invisible plumbing rather than a screen. | A read-only delivery-log viewer (F12-006) — dispatch logic itself is never rendered. |
| **13** API Integration Hub | The one module with **zero** `V/C/F/A` cells for any non-Super-Admin identity in the matrix — appropriately, the least UI investment of all 15. | A connector status/config screen only (F13-002) — no end-user-facing surface exists to stub beyond that. |
| **15** Data Migration | Pre-launch, one-time-use tooling; not something a demo audience interacts with repeatedly. | An upload/validate/reconcile screen shell (F15-001) without the full trial-vs-final cutover ceremony (F15-005). |

**Definition of done:** every nav item from doc 02's Super Administrator tree resolves to *something* (no 404s), even though these four modules stay intentionally thin relative to Phases 1–2.

## Phase Map

```mermaid
flowchart LR
    subgraph P0["Phase 0 — Foundation"]
        M01["01 Roles/Posts<br/>+ design system, shells, mockApi"]
    end
    subgraph P1["Phase 1 — Citizen-Facing"]
        M06[06] --> M07[07] --> M08[08] --> M09[09] --> M11[11] --> M10[10]
    end
    subgraph P2["Phase 2 — Officer Core"]
        M03[03] --> M04[04] --> M05[05] --> M14[14]
    end
    subgraph P3["Phase 3 — Stubs"]
        M02[02] ~~~ M12[12] ~~~ M13[13] ~~~ M15[15]
    end
    P0 --> P1 --> P2 --> P3
```

---

**Next doc:** `docs/08-DATA-MODEL-OVERVIEW.md` — the Person → Post → Role → Module entities and core domain objects (Project, Unit, Application, Payment, Allotment) that back the fixtures (doc 04), the flow diagrams (doc 06), and every module in this build sequence.
