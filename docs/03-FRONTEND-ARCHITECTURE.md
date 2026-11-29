# Frontend Architecture — One Design System, Two Shells

**Purpose:** Define how the **BDA Officer Console** and the **Citizen Portal** (identified in [`02-INFORMATION-ARCHITECTURE.md`](02-INFORMATION-ARCHITECTURE.md)) are built as one React + TypeScript codebase, one **shadcn/ui**-based design system, and one mock-API layer, while diverging in nav, guarding, and tone. This is the frontend prototype referenced in [`01-ROLES-AND-POSTS-MATRIX.md`](01-ROLES-AND-POSTS-MATRIX.md) (role-switcher, route guarding, conditional UI).

**Stack:** React + TypeScript + Vite · Tailwind CSS · shadcn/ui (Radix primitives) · TanStack Query · MSW (Mock Service Worker) for the mock API.

**Sources reconciled:**
- `docs/01-ROLES-AND-POSTS-MATRIX.md` — identity model, permission legend, Post→Role→Module access
- `docs/02-INFORMATION-ARCHITECTURE.md` — per-identity nav trees, the two-shell split, the Approver/Auditor toggles
- `modules/06-*/features/F06-004-*` — Citizen Portal shell & ownership isolation
- `modules/14-*/features/F14-001-*` — Analytics shell, role-based dashboard views, KPI/drill-through pattern
- `modules/12-*/features/F12-001-*` — in-app notification centre pattern (shared by both shells)

---

## 1. The Core Idea

One shell is not a fork of the other. Both are thin wrappers around the **same** component library, token set, and data-fetching layer. What changes between them is *configuration*, not *code*:

```
                ┌─────────────────────────────┐
                │       Design System          │
                │  tokens · primitives ·       │
                │  components · patterns       │
                └───────────────┬──────────────┘
                                │  (imported by both)
              ┌─────────────────┴─────────────────┐
              │                                     │
   ┌──────────▼──────────┐             ┌────────────▼───────────┐
   │  BDA Officer Console │             │     Citizen Portal      │
   │  shell (Post-driven) │             │   shell (Citizen-only)  │
   │  nav: 02 §1–8         │             │   nav: 02 §9             │
   └──────────────────────┘             └─────────────────────────┘
```

If a component needs to look or behave differently per shell, that difference is expressed as a **prop or a token override** (e.g. `<AppShell variant="officer">` vs `<AppShell variant="citizen">`), never as a duplicated component tree.

## 2. Shared Design System Layer

Everything in this layer is shell-agnostic — it has no idea whether it's rendering inside the Officer Console or the Citizen Portal.

### 2.1 Tokens
- **Color, spacing, radius, elevation, type scale** — shadcn/ui's standard token model: CSS variables in `globals.css` (`--background`, `--foreground`, `--primary`, `--muted`, `--border`, …), mapped into Tailwind's theme via `tailwind.config.ts`. One token set, so both shells inherit the same visual rhythm out of the box.
- **`--primary` and `--gradient-primary` (the blue → green brand, see `docs/05-DESIGN-SYSTEM.md`) are shared, not shell-specific** — both shells are one product, and the matrix (doc 01) already tells them apart by *what's in the nav*, not by hue. Where the two shells do diverge visually is chrome density and copy tone (§3 below), scoped via `[data-shell="officer"]` / `[data-shell="citizen"]` attribute selectors on layout primitives only — never on `--primary` itself.
- **Permission badge colors** are tokens too, and are the *same* in both shells, since Citizen-visible cells and officer-visible cells use the identical legend from matrix §3. They extend shadcn's existing `Badge` variants rather than inventing a new component:

  | Badge | shadcn `Badge` variant | Token | Meaning |
  |---|---|---|---|
  | `F` | `variant="full"` (custom) | `--badge-full` | Full — create, edit, deactivate, configure |
  | `C` | `variant="secondary"` | `--badge-create` | Create/Process |
  | `A` | `variant="default"` | `--badge-approve` | Approve |
  | `V` | `variant="outline"` | `--badge-view` | View only |

### 2.2 Primitives — shadcn/ui as the foundation
Layout/structural building blocks with no domain knowledge: `AppShell`, `Sidebar`, `TopBar`, `PageHeader`, `PageContainer`, `Toast`, `EmptyState`, `Skeleton`. Wherever shadcn/ui already ships the primitive, we use it directly instead of writing our own: `Card`, `Dialog` (→ `Modal`), `Sheet` (→ `Drawer`), `Table`, `DropdownMenu`, `Tabs`, `Form` (React Hook Form + Zod bindings), `Toast` (Sonner).

shadcn/ui is a **copy-in-repo** kit, not an npm dependency: `npx shadcn add <component>` generates the component's source straight into `src/components/ui/`, owned and editable like any other file in this repo. That matches the two-shell token-override model in §2.1 exactly — the same generated `card.tsx` renders differently per shell purely from the CSS variables it inherits, with zero forking of the component itself.

### 2.3 Component Library
Domain-shaped but identity-agnostic — composed from shadcn primitives, driven entirely by data/props, reused across every module page in both shells:

| Component | Used for | Built from (shadcn) | Grounded in |
|---|---|---|---|
| `PermissionBadge` | Renders F/C/A/V chip next to any nav item or page title | `Badge` (custom variants) | Matrix §3 legend |
| `DataTable` | Registers/masters — projects, units, applications, payments, NOC requests | `Table` + TanStack Table | F02-*, F03-001, F04-001, F07-*, F08-*, F11-* |
| `StatusPill` | Lifecycle state — unit status, application status, cancellation status | `Badge` | F04-004, F07-004, F10-* |
| `ApprovalQueueCard` / `ApprovalActionBar` | Approve/Reject/Send Back/Hold/Reassign/Delegate/Clarify | `Card` + `DropdownMenu` + `Dialog` | Matrix §4 footnote, Approver additive toggle (doc 02 §7) |
| `KpiCard` + `DashboardFilterBar` | Role-based dashboard KPIs, trend/distribution, drill-through | `Card` + `Select` + `DatePicker` (Popover + Calendar) | F14-001 |
| `NotificationBell` + `NotificationInbox` | Unread count, read/unread state, source-linked navigation | `Popover` + `ScrollArea` + `Badge` | F12-001 |
| `DocumentUploader` / `DocumentViewer` | Project docs, unit docs, sale deed uploads, NOC letters | `Dialog` + `Progress` | F03-002, F04-003, F09-* |
| `OwnershipGuard` | Wraps any record view; denies render if record isn't owned by the current identity | (logic-only, no UI) | F06-004 (citizen ownership isolation) |
| `AuditReadOnlyBanner` | Renders when Auditor flag is active; suppresses all action buttons below it | `Alert` | Matrix §6 ("single global read-only flag") |

Because `ApprovalQueueCard`, `KpiCard`, and `NotificationBell` all appear in **both** shells' nav trees (doc 02 §1–9 all reference dashboards/notifications), building them once on top of shadcn primitives and parameterizing by data is what keeps the two shells visually and behaviorally consistent.

## 3. Shell-Specific Layer

This is the only layer allowed to know it's "the Officer Console" or "the Citizen Portal."

| Concern | Officer Console | Citizen Portal |
|---|---|---|
| **Nav source** | doc 02 §1–8 (Post column → sidebar items) | doc 02 §9 (Citizen column → sidebar items) |
| **Route guard key** | `(activePost, module)` — per doc 02 "Notes for the Frontend Build" | `(citizenId, ownedRecord)` — per F06-004 ownership isolation |
| **Extra chrome** | Approver toggle switch, Auditor read-only banner | Personal summary cards (active applications, dues, downloads, unread notifications) per F06-004 |
| **Dashboard variant** | Management / Engineering / Accounts dashboards (F14-002–004) | Citizen dashboard, own data only (F14-005) |
| **Density/tone** | Compact `DataTable` density (doc 05 §3), sidebar dark surface (`--sidebar-*` tokens) | Comfortable density default, lighter/friendlier chrome — same `--primary`/`--gradient-primary` brand throughout |

## 4. Identity & Session Context

A single `IdentityProvider` sits above both shells and drives everything downstream — this is what makes the doc-02 "role switcher" possible in a prototype without two separate apps:

```tsx
type Identity =
  | { kind: "post"; post: PostName; approverFor?: { module: string; level: number }[] }
  | { kind: "citizen"; citizenId: string }
  | { kind: "auditor" };

const IdentityContext = createContext<Identity>(...);
```

- `useNavTree()` reads the active `Identity`, looks up its column in the matrix-derived config (§5 below), and returns the sidebar structure straight from doc 02.
- `usePermission(module)` returns the badge (`F/C/A/V/—`) for the active identity + module, used to conditionally render action buttons (e.g. hide "Edit" if badge is `V`).
- Switching identity in the demo role-switcher only replaces the `Identity` value — the shell, primitives, and component library never re-mount.

## 5. Matrix-as-Config

The nav trees in doc 02 and the guard logic here should not be hand-maintained twice. Both are generated from **one config object** that mirrors matrix §4 exactly:

```ts
// permissions.config.ts — one row per matrix row, one key per matrix column
export const MODULE_ACCESS: Record<ModuleId, Record<Identity["kind"] | PostName, Badge | "—">> = {
  "01": { superAdmin: "F", engineeringOfficer: "—", /* … */ auditor: "V", citizen: "—" },
  "03": { superAdmin: "F", engineeringOfficer: "F", /* … */ approver: "A", citizen: "V" },
  // … 15 rows, matching docs/01-ROLES-AND-POSTS-MATRIX.md §4 verbatim
};
```

`useNavTree()` and route guards both read from `MODULE_ACCESS`; doc 02's per-identity trees are the human-readable rendering of this same table. If the matrix changes, this file changes, and both shells update automatically — no drift between the two docs and the code.

## 6. Mock API Pattern

The SoW's feature specs (Inputs/Outputs/Business Rules sections) describe request/response contracts, not a live backend — the prototype needs a mock layer that both shells hit identically, and that swaps for the real API later without touching a single component.

- **One fetch boundary.** Every module's `api/` folder calls into `src/api/client.ts` — one typed wrapper (`apiGet`, `apiPost`, …). This is the *only* file in the codebase aware of whether it's pointed at a mock or a live backend.
- **MSW intercepts at the network layer**, not by stubbing the fetch client. Component code, TanStack Query hooks, loading states, and error boundaries all exercise the exact same code path they'll use against the real API — nothing behaves differently "because it's a mock."
- **Handlers mirror modules 1:1.** `src/mocks/handlers/03-housing-project-management.ts`, `.../07-application-first-come-booking.ts`, etc. — one handler file per `modules/0X-*` folder, so a feature spec's Inputs/Outputs section maps directly onto a handler's request/response shape, and F0X-00Y IDs are traceable straight into the handler that implements them.
- **Fixtures are shared, not per-screen.** `src/mocks/fixtures/` holds seed data per module (projects, units, applications, payments, NOC requests…) so the same unit ID or application number resolves consistently across every screen that references it.
- **Handlers enforce the same rules the real system will.** A handler reads the caller's active `Identity` off a request header set by `IdentityProvider`, applies `MODULE_ACCESS` (§5) for Post/Approver/Auditor access and citizen-ownership filtering for the Citizen Portal (F06-004) — so switching identities in the demo changes *what data comes back*, not just which nav items render.
- **Latency/error simulation is a handler option** (`withLatency(300)`, `withErrorRate(0.1)`), so loading, empty, and error states can be demoed without one-off UI written just for demos.
- **TanStack Query sits in front of the client** for caching and invalidation, so its behavior in the prototype is identical to production — swapping mock for live only ever touches `src/api/client.ts`'s base URL / mode flag.
- **Toggle:** `VITE_API_MODE=mock` boots `src/mocks/browser.ts` (`setupWorker(...handlers).start()`) once in `main.tsx`; `VITE_API_MODE=live` skips that call. No component, page, or shell changes either way.

```
src/
  api/
    client.ts           # single fetch wrapper; only file aware of mock vs. live
  mocks/
    browser.ts           # MSW worker bootstrap, gated by VITE_API_MODE
    handlers/             # one file per module, mirrors modules/0X-*
      03-housing-project-management.ts
      07-application-first-come-booking.ts
      ...
    fixtures/             # seed data per module, shared by handlers + tests
```

## 7. Proposed Folder Structure

```
src/
  design-system/
    tokens/            # globals.css (shadcn CSS vars), tailwind.config.ts theme extension
    primitives/         # AppShell, Sidebar, TopBar, PageHeader, EmptyState, ...
    components/         # DataTable, StatusPill, KpiCard, ApprovalQueueCard, ...
      ui/                # shadcn/ui-generated primitives (card.tsx, dialog.tsx, table.tsx, ...) — owned code, not a dependency
  lib/
    utils.ts             # cn() helper + other shadcn-required utilities
  shells/
    officer-console/    # nav config, route tree, Approver toggle, Auditor banner
    citizen-portal/     # nav config, route tree, ownership guard wiring
  identity/
    IdentityProvider.tsx
    permissions.config.ts   # generated/kept in sync with matrix §4
    useNavTree.ts
    usePermission.ts
  api/
    client.ts
  mocks/
    browser.ts
    handlers/
    fixtures/
  modules/               # one folder per SoW module (01-user-role-management … 15-data-migration)
    03-housing-project-management/
      pages/
      api/               # calls into src/api/client.ts; response shape matches src/mocks/handlers/03-*
components.json           # shadcn CLI config: style, tailwind paths, aliases
```

**Conventions:**
- `src/modules/0X-*` names match `modules/0X-*` in this repo exactly (same slug, same numbering) — a feature spec at `modules/03-housing-project-management/features/F03-001-*.md` has its page at `src/modules/03-housing-project-management/pages/` and its mock handler at `src/mocks/handlers/03-housing-project-management.ts`. Three parallel trees, one index.
- `design-system/components/ui/` is never hand-edited into divergence between shells — if a shell needs a different look, that's a token override (§2.1), not a fork of the generated file.
- New shadcn components are added via `npx shadcn add <name>`, never hand-rolled from scratch, so upstream fixes/accessibility patches can be re-pulled.

## 8. What This Buys the Prototype

- **No visual drift** — because both shells import the same `design-system/`, a change to `Card` or `PermissionBadge` shows up identically in the Officer Console and the Citizen Portal.
- **No permission drift** — because nav (doc 02) and guarding (this doc) both read `MODULE_ACCESS`, the matrix stays the single source of truth per doc 01's stated purpose.
- **No mock-vs-live drift** — because MSW intercepts at the network layer behind one `client.ts`, going from prototype to a real backend is a config flag, not a rewrite.
- **Cheap to demo** — switching identity in the role-switcher is a context value change, not a route to a different build.

---

**Next doc:** `docs/04-MOCK-DATA-STRATEGY.md` — how fixtures are structured per entity, how the `mockApi` layer serves them with artificial latency, and how the same gateway seam swaps in a real backend later.
