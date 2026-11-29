# Information Architecture — Nav Tree per Identity

**Purpose:** Sidebar/navigation structure for the frontend prototype, one tree per selectable identity. Every item below is generated directly from a cell in [`01-ROLES-AND-POSTS-MATRIX.md`](01-ROLES-AND-POSTS-MATRIX.md) §4 — no module appears in an identity's nav unless that identity's column has a **V / C / F / A** value (not `—`) in that module's row. Badges and parenthetical scope notes are carried over unchanged from the matrix.

**Method:**
- Read the matrix **column-wise** (one column = one identity).
- For every row where the cell ≠ `—`, emit one sidebar item: `## Module Name — [BADGE]` (+ scope note if the cell has one).
- Module order follows the matrix row order (01→15) — this is also the intended sidebar order.
- Module 14 (Analytics Dashboards & Reports) gets its sub-items from §5 (Dashboard Ownership) instead of being a flat leaf, since that's the one row where the matrix itself already names a specific dashboard per identity.
- Legend (from matrix §3): **F** Full · **C** Create/Process · **A** Approve · **V** View only.

## App Shells

Per matrix §6, there are **two app shells**, not one nav tree reused nine times:

| Shell | Identities |
|---|---|
| **BDA Officer Console** | Super Administrator, Engineering Officer, Housing/Estate Officer, Accounts Officer, Registration Officer, Possession Officer, Auditor |
| **Citizen Portal** | Citizen |

**Approver** is not a shell of its own — it's an additive toggle on top of whichever Post is active (matrix §2, §4 footnote). Wherever a module's Approver-column cell is `A`, that module's nav item gains a nested **My Approvals** entry, visible only when the "acting as Approver for Module X" toggle is on.

---

## 1. Super Administrator

All 15 modules are non-`—` in this column — Super Admin is the only identity with a nav entry for every module.

```
BDA Officer Console
├─ 01 User & Role Management ................ [F]
├─ 02 Master Data & System Configuration ...... [F]
├─ 03 Housing Project Management .............. [F]
├─ 04 Flats/Villas Inventory & Status ......... [F]
├─ 05 Housing Notification Management ......... [F]
├─ 06 Citizen Registration Portal ............. [V]
├─ 07 Application & First-Come Booking ........ [V]
├─ 08 Online Payment Management ............... [V]
├─ 09 Allotment, Sale Deed, Registration & Possession [V]
├─ 10 Cancellation, Refund & Auto-Cancellation . [V]
├─ 11 Bank Loan / NOC Management ............... [V]
├─ 12 Notification Service (templates/config) .. [F]
├─ 13 API Integration Hub ...................... [F]
├─ 14 Analytics Dashboards & Reports (config) .. [F]
│   ├─ Management Dashboard
│   ├─ Engineering Dashboard
│   ├─ Accounts Dashboard
│   ├─ Citizen Dashboard
│   └─ Dashboard Configuration
└─ 15 Data Migration ........................... [F]
```

## 2. Engineering Officer

```
BDA Officer Console
├─ 02 Master Data & System Configuration ...... [C]
├─ 03 Housing Project Management .............. [F]
├─ 04 Flats/Villas Inventory & Status ......... [F]
├─ 05 Housing Notification Management ......... [V]
├─ 14 Analytics Dashboards & Reports
│   └─ Engineering Dashboard ................... [V]
└─ 15 Data Migration ........................... [V]
```
*(No entry for 01, 06, 07, 08, 09, 10, 11, 12, 13 — `—` in the matrix.)*

## 3. Housing/Estate Officer

```
BDA Officer Console
├─ 02 Master Data & System Configuration ...... [V]
├─ 03 Housing Project Management .............. [V]
├─ 04 Flats/Villas Inventory & Status ......... [V]
├─ 05 Housing Notification Management ......... [F]
├─ 06 Citizen Registration Portal (offline reg. support) [C]
├─ 07 Application & First-Come Booking ........ [F]
├─ 08 Online Payment Management ............... [V]
├─ 09 Allotment, Sale Deed, Registration & Possession (allotment) [F]
├─ 10 Cancellation, Refund & Auto-Cancellation . [C]
├─ 11 Bank Loan / NOC Management (NOC desk) .... [F]
└─ 14 Analytics Dashboards & Reports ........... [V]
```
*(No entry for 01, 12, 13, 15.)*

## 4. Accounts Officer

```
BDA Officer Console
├─ 02 Master Data & System Configuration ...... [V]
├─ 03 Housing Project Management .............. [V]
├─ 04 Flats/Villas Inventory & Status ......... [V]
├─ 07 Application & First-Come Booking ........ [V]
├─ 08 Online Payment Management ............... [F]
├─ 09 Allotment, Sale Deed, Registration & Possession [V]
├─ 10 Cancellation, Refund & Auto-Cancellation (refund payment) [C]
├─ 11 Bank Loan / NOC Management ............... [V]
└─ 14 Analytics Dashboards & Reports
    └─ Accounts Dashboard ...................... [V]
```
*(No entry for 01, 05, 06, 12, 13, 15.)*

## 5. Registration Officer

```
BDA Officer Console
├─ 02 Master Data & System Configuration ...... [V]
├─ 09 Allotment, Sale Deed, Registration & Possession (sale deed & registration) [F]
└─ 14 Analytics Dashboards & Reports ........... [V]
```
*(Narrowest internal Post — no entry for 01, 03, 04, 05, 06, 07, 08, 10, 11, 12, 13, 15.)*

## 6. Possession Officer

```
BDA Officer Console
├─ 02 Master Data & System Configuration ...... [V]
├─ 09 Allotment, Sale Deed, Registration & Possession (possession) [F]
└─ 14 Analytics Dashboards & Reports ........... [V]
```
*(No entry for 01, 03, 04, 05, 06, 07, 08, 10, 11, 12, 13, 15.)*

## 7. Approver *(additive toggle, not a standalone shell)*

Rendered as a **My Approvals** section nested into whichever Post's console has the toggle on, sourced from every `A` cell in the Approver column:

```
My Approvals  (visible when "Acting as Approver" is toggled on)
├─ 03 Housing Project Management ............... [A]
├─ 04 Flats/Villas Inventory & Status .......... [A]
├─ 05 Housing Notification Management .......... [A]
├─ 07 Application & First-Come Booking ......... [A]
├─ 08 Online Payment Management ................ [A]
├─ 09 Allotment, Sale Deed, Registration & Possession (each stage) [A]
├─ 10 Cancellation, Refund & Auto-Cancellation .. [A]
├─ 11 Bank Loan / NOC Management ................ [A]
└─ 14 Analytics Dashboards & Reports
    └─ Management Dashboard ..................... [V]
```
*(No approval step modeled for 01, 02, 06, 12, 13, 15.)*

## 8. Auditor *(cross-cutting, read-only)*

Every module row carries `V` in the Auditor column — the simplest tree, and the one place a single global "read-only" flag can substitute for per-item logic (matrix §6):

```
BDA Officer Console  (read-only everywhere — no action buttons render)
├─ 01 User & Role Management .................. [V]
├─ 02 Master Data & System Configuration ...... [V]
├─ 03 Housing Project Management .............. [V]
├─ 04 Flats/Villas Inventory & Status ......... [V]
├─ 05 Housing Notification Management ......... [V]
├─ 06 Citizen Registration Portal .............. [V]
├─ 07 Application & First-Come Booking ......... [V]
├─ 08 Online Payment Management ................ [V]
├─ 09 Allotment, Sale Deed, Registration & Possession [V]
├─ 10 Cancellation, Refund & Auto-Cancellation .. [V]
├─ 11 Bank Loan / NOC Management ................ [V]
├─ 12 Notification Service ...................... [V]
├─ 13 API Integration Hub ....................... [V]
├─ 14 Analytics Dashboards & Reports ............ [V]
└─ 15 Data Migration ............................ [V]
```

## 9. Citizen *(external identity — separate shell)*

```
Citizen Portal
├─ 03 Housing Project Management (published only) [V]
├─ 04 Flats/Villas Inventory & Status (published only) [V]
├─ 05 Housing Notification Management (active only) [V]
├─ 06 Citizen Registration Portal (self) ........ [F]
├─ 07 Application & First-Come Booking (online) . [C]
├─ 08 Online Payment Management (own payments) ... [C]
├─ 09 Allotment, Sale Deed, Registration & Possession (download own docs) [V]
├─ 10 Cancellation, Refund & Auto-Cancellation (request) [C]
├─ 11 Bank Loan / NOC Management (request) ....... [C]
├─ 12 Notification Service (own notifications) ... [V]
└─ 14 Analytics Dashboards & Reports
    └─ Citizen Dashboard (own data only) .......... [V]
```
*(No entry for 01, 02, 13, 15 — internal-only modules never surface in the Citizen Portal.)*

---

## Cross-Identity Summary

| Module | SA | EO | HEO | AO | RO | PO | Appr* | Aud | Cit |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 01 User & Role Management | ✓ | | | | | | | ✓ | |
| 02 Master Data & System Config | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | | ✓ | |
| 03 Housing Project Management | ✓ | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 04 Flats/Villas Inventory & Status | ✓ | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 05 Housing Notification Management | ✓ | ✓ | ✓ | | | | ✓ | ✓ | ✓ |
| 06 Citizen Registration Portal | ✓ | | ✓ | | | | | ✓ | ✓ |
| 07 Application & First-Come Booking | ✓ | | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 08 Online Payment Management | ✓ | | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 09 Allotment/Sale Deed/Registration/Possession | ✓ | | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 10 Cancellation, Refund & Auto-Cancellation | ✓ | | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 11 Bank Loan / NOC Management | ✓ | | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| 12 Notification Service | ✓ | | | | | | | ✓ | ✓ |
| 13 API Integration Hub | ✓ | | | | | | | ✓ | |
| 14 Analytics Dashboards & Reports | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 15 Data Migration | ✓ | ✓ | | | | | | ✓ | |

## Notes for the Frontend Build

- Route guarding keys off **(active Post, module)**, exactly as matrix §6 specifies — the Approver toggle and Auditor flag layer on top rather than replacing this key.
- Module 14 is the only module whose sidebar sub-items are themselves identity-specific (per matrix §5, Dashboard Ownership) — every other module is a flat leaf.
- Badge letters (`F/C/A/V`) should render as the same visual chip used in the matrix, so a user switching identities in the demo can see permission *level* change, not just which items disappear.

**Next doc:** `docs/03-FRONTEND-ARCHITECTURE.md` — how the two app shells (BDA Officer Console vs. Citizen Portal) share a design system while diverging in nav and route guarding.
