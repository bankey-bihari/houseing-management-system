# CLAUDE.md — bda-hms-frontend

Frontend prototype for the BDA Housing Management System. **This is a mock-only prototype — there is no backend, and none should ever be added.** Every screen reads/writes through `mockApi` gateways backed by an in-memory store. Do not suggest, scaffold, or wire up a real HTTP backend, database, or auth provider unless the user explicitly asks for that to change.

## Read these first

- `docs/01-ROLES-AND-POSTS-MATRIX.md` — the Module × Post permission matrix. `src/auth/permissions.config.ts` (`MODULE_ACCESS`) is a direct transcription of §4 — if the matrix changes, update that file to match, not the other way around.
- `docs/02-INFORMATION-ARCHITECTURE.md` — nav tree per identity. `src/auth/useNavTree.ts` generates the sidebar/top-nav from `MODULE_ACCESS`; don't hand-maintain a separate nav list anywhere.
- `docs/03-FRONTEND-ARCHITECTURE.md` — one design system, two shells (`OfficerConsoleLayout` / `CitizenPortalLayout`). Shell distinction is chrome/density, never color — both shells share `--primary`/`--gradient-primary`.
- `docs/04-MOCK-DATA-STRATEGY.md` — the mock layer's design. **Adapted for this repo:** fixtures are typed `.ts` modules (not raw `.json`) for compile-time safety, and each module owns its own `mocks/fixtures.ts` + `mocks/gateway.ts` (co-located, not centralized under a top-level `src/mocks/fixtures/`) — `src/mocks/` holds only the shared engine (`db.ts`, `delay.ts`, `scope.ts`). The underlying principles (fixtures = data, gateway = behavior + latency + scoping, real API is a swap-in behind the same interface) are unchanged.
- `docs/05-DESIGN-SYSTEM.md` — token values. Implemented verbatim in `src/shared/styles/globals.css`, wired via Tailwind v4's `@theme inline` (not a `tailwind.config.ts` color extension — this repo is on Tailwind v4, which doc 05's example predates).
- `docs/07-BUILD-SEQUENCE.md` — the module build order. Check this before adding depth to a module that's "not built yet" per its `ComingSoon` placeholder.
- `docs/08-DATA-MODEL-OVERVIEW.md` — entity shapes. `src/domain/types.ts` and `src/domain/calculations.ts` are the trimmed prototype subset of this doc; extend them per-module as real screens land, don't duplicate a type inline in a module.
- `docs/10-COMPONENT-LIBRARY.md` — the reusable UI primitive audit: Props/Variants/Usage/Accessibility for all 20 components (Button through Alert). Check here before hand-rolling any list, filter, search box, upload, timeline, or chart — most already exist in `src/shared/components/` or `src/shared/components/ui/`.
- `modules/` (one level up, sibling to this repo) — the original feature specs (`F0X-00Y-*.md`) and each module's `screens.md` inventory. `src/modules/NN-*/` mirrors `modules/NN-*/` 1:1 by number and slug — point Claude at both when building a module's real screens.

## Current build state

- **Real, working:** Module 01 (Person/Post registers), Module 06 (portal landing, inventory browse, unit detail), Module 07's citizen wizard (select property → applicant details → review → payment → booking confirmed) — reading live mock data through TanStack Query.
- **Fixtures seeded but no officer screens yet:** Modules 03 (Projects) and 04 (Units) — their data backs Module 06's citizen inventory; their own officer-facing List/Detail screens are still a `ComingSoon` placeholder.
- **Placeholder only:** every other module (`screens/Placeholder.tsx` + `ComingSoon`), including Module 07's own officer-facing verification queue and Booking Register/Detail (F07-003/F07-004's non-wizard screens) and Module 08's checkout/dues screens. Module 07's wizard steps 4-5 currently run a mock booking-amount payment inline (see `modules/07-application-first-come-booking/mock-data.md` in the parent repo) rather than waiting on Module 08 — a deliberate interim shortcut, documented in `docs/07-BUILD-SEQUENCE.md`. Build the rest in the order in that doc, not alphabetically or by number.

## Conventions

- **No hardcoded colors.** Never use a raw hex value or an arbitrary Tailwind color utility (`bg-blue-500`, `text-[#2563EB]`). Only semantic tokens (`bg-primary`, `text-muted-foreground`, `bg-badge-approve`) — see `docs/05-DESIGN-SYSTEM.md` §5.
- **shadcn components live in `src/shared/components/ui/`** (aliased via `components.json`, not the shadcn default `src/components/ui`). Add new ones with `npx shadcn@latest add <name>` — never hand-roll a primitive shadcn already ships. Note: on this machine the shadcn CLI's alias resolution silently wrote to a literal `./@/...` directory instead of `./src/...` on first run; if that happens again, move the generated files into `src/shared/components/ui/` and delete the stray `@/` folder.
- **Module folder mirrors the spec folder.** `src/modules/NN-slug/` must match `modules/NN-slug/` in the parent repo exactly — same number, same slug. Each has `screens/`, `components/`, `mocks/` (fixtures + gateway), and a `routes.tsx` exporting `moduleRoutes: RouteObject[]`.
- **Derived fields are never stored.** Total cost, balance due date, outstanding balance, refund amount — these are pure functions in `src/domain/calculations.ts`, computed at render/query time, not fields on a fixture.
- **Identity switching is a context value change, not a route change.** `useIdentity()` / `IDENTITIES` in `src/auth/IdentityProvider.tsx` — switching identity must never remount the shell.
- **Route guarding is content-level, not route-registration-level.** Every module route is mounted for every identity; a screen itself calls `usePermission(moduleId)` and renders accordingly (or an `EmptyState`/redirect) if the badge is `"—"`. This keeps the router static and avoids reactive route trees.
- **Package manager:** npm (a `package-lock.json` is committed — don't switch to yarn/pnpm without asking).
- **Stack:** React 19 + TypeScript + Vite + Tailwind v4 (`@tailwindcss/vite`, no PostCSS config needed) + shadcn/ui (`new-york` style) + React Router (data router) + TanStack Query + React Hook Form + Zod + Inter (self-hosted via `@fontsource-variable/inter`, per docs/05 §2.1 — never a Google Fonts `<link>`).

## Commands

- `npm run dev` — dev server
- `npm run build` — `tsc -b && vite build` (type-checks before bundling — treat a failing build as a real error, not a lint nit)
- `npx shadcn@latest add <component>` — pull in a new shadcn primitive

## What NOT to do

- Don't add a real backend, real auth, or a real payment gateway integration — this is explicitly a mock-only prototype (see top of this file).
- Don't invent new permission levels beyond F/C/A/V — that's the whole legend, from `docs/01-ROLES-AND-POSTS-MATRIX.md` §3.
- Don't build a module's full screen set ahead of its phase in `docs/07-BUILD-SEQUENCE.md` without checking with the user first — the placeholder-vs-real split is a deliberate, agreed scope decision, not an oversight.
