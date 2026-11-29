# Roles & Posts Matrix — BDA Housing Management System

**Purpose:** Single source of truth for who (which Post/Role) can see and do what, across all 15 modules. This drives the React app's role-switcher, route guarding, and conditional UI in the frontend prototype.

**Sources reconciled:**
- [`SoW_BDA_Housing_Management_System.md`](../SoW_BDA_Housing_Management_System.md) — Sections 2 (User Management), 3 (Approval Process), 23 (Dashboards), 28 (Security)
- `modules/01-user-role-management/features/*.md` — Person → Post → Role model (F01-001 to F01-003)
- `Actors` field across all 15 modules' `features/*.md` files

---

## 1. Identity Model (from Module 01)

The system does **not** assign permissions to a Person directly. Authority flows:

```
Person  →  Post (organisational position)  →  Role (permission set)  →  Module access
```

- A Person can hold one or more Posts over time (with effective dates); one Post is marked **primary/active** for session authority.
- A Post has one Role. Role → permissions are managed independently (F01-002) so the same Role can be reused across multiple Posts if needed.
- **Citizen** is a separate identity type (F01-005, Citizen Credential Linkage) — not a Post, not part of the internal org hierarchy. Citizens authenticate into the Citizen Portal only.
- **Approver** is not a fixed Post — it's a capability mapped to one or more Posts *per module, per approval level* (SoW Section 3: "any number of approval levels," "configure separate approval processes for different modules"). A Post such as Engineering Officer can be an L1 approver for Module 03 and not an approver at all for Module 08.
- **Auditor** and **System** are cross-cutting: Auditor is read-only across every module; System is the automated actor for auto-cancellation, notification dispatch, and status transitions — not a human login.

## 2. The 7 Internal Posts (+ 1 external identity)

| # | Post | Typical Section (SoW) | Core Responsibility |
|---|---|---|---|
| 1 | **Super Administrator** | System Administration | Users, roles, posts, masters, approval-hierarchy config, system parameters |
| 2 | **Engineering Officer** | Engineering Section | Housing project & Flats/Villas creation, inventory, technical documents |
| 3 | **Housing/Estate Officer** | Housing Section | Notifications, application intake (online+offline), booking, allotment, NOC/loan liaison, citizen support |
| 4 | **Accounts Officer** | Accounts Section | Payment verification, reconciliation, refunds, financial reports |
| 5 | **Registration Officer** | Registration Section | Draft/registered Sale Deed, registration data |
| 6 | **Possession Officer** | Possession Section | Possession verification, Possession Letter issuance |
| 7 | **Approver** *(capability, not a fixed desk)* | Configurable per SoW §3 — assignable to any Post above, or to senior authority/Commissioner | Approve / Reject / Send Back / Hold / Reassign / Delegate / Request Clarification, at any configured level (L1…Ln) |
| — | **Auditor** *(cross-cutting, read-only)* | Compliance | Read-only access across all modules + audit trail |
| — | **Citizen** *(external, not a Post)* | — | Self-service portal: own applications, payments, documents only |

> For the frontend role-switcher, implement **9 selectable identities**: the 7 Posts + Auditor + Citizen. "Approver" should be toggleable on top of any internal Post (e.g., "Engineering Officer — L1 Approver for Module 03") since it's a per-module flag, not a separate login — see §4.

## 3. Permission Legend

| Symbol | Meaning |
|---|---|
| **F** | Full — create, edit, deactivate, configure |
| **C** | Create/Process — data entry, initiate, upload |
| **A** | Approve — act on items in their approval queue (Approve/Reject/Send Back/Hold/Reassign/Delegate/Clarify) |
| **V** | View only |
| **—** | No access |

## 4. Module × Post Permission Matrix

| # | Module | Super Admin | Engineering Officer | Housing/Estate Officer | Accounts Officer | Registration Officer | Possession Officer | Approver* | Auditor | Citizen |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| 01 | User & Role Management | F | — | — | — | — | — | — | V | — |
| 02 | Master Data & System Configuration | F | C | V | V | V | V | — | V | — |
| 03 | Housing Project Management | F | F | V | V | — | — | A | V | V *(published only)* |
| 04 | Flats/Villas Inventory & Status | F | F | V | V | — | — | A | V | V *(published only)* |
| 05 | Housing Notification Management | F | V | F | — | — | — | A | V | V *(active only)* |
| 06 | Citizen Registration Portal | V | — | C *(offline reg. support)* | — | — | — | — | V | F *(self)* |
| 07 | Application & First-Come Booking | V | — | F | V | — | — | A | V | C *(online)* |
| 08 | Online Payment Management | V | — | V | F | — | — | A | V | C *(own payments)* |
| 09 | Allotment, Sale Deed, Registration & Possession | V | — | F *(allotment)* | V | F *(sale deed & registration)* | F *(possession)* | A *(each stage)* | V | V *(download own docs)* |
| 10 | Cancellation, Refund & Auto-Cancellation | V | — | C | C *(refund payment)* | — | — | A | V | C *(request)* |
| 11 | Bank Loan / NOC Management | V | — | F *(NOC desk)* | V | — | — | A | V | C *(request)* |
| 12 | Notification Service (SMS/Email/Portal engine) | F *(templates/config)* | — | — | — | — | — | — | V | V *(own notifications)* |
| 13 | API Integration Hub | F | — | — | — | — | — | — | V | — |
| 14 | Analytics Dashboards & Reports | F *(config)* | V *(Engineering dashboard)* | V | V *(Accounts dashboard)* | V | V | V *(Management dashboard)* | V | V *(own data only)* |
| 15 | Data Migration | F | V | — | — | — | — | — | V | — |

\* **Approver** access is additive: any internal Post can be flagged as the configured approver for a given module + level (SoW §3). The "A" cells above indicate which modules typically carry an approval step, not a separate login.

## 5. Dashboard Ownership (from SoW §23)

| Dashboard | Primary Owner(s) |
|---|---|
| Management Dashboard | Super Admin, Approver/senior authority |
| Engineering Dashboard | Engineering Officer |
| Accounts Dashboard | Accounts Officer |
| Citizen Dashboard | Citizen |

## 6. Notes for the Frontend Build

- Model the role-switcher as **9 identities** (§2) with an **"acting as approver for module X, level N"** toggle rather than a 10th role — keeps the demo faithful to the configurable-approval-hierarchy requirement (SoW §3).
- Route guarding in the prototype should key off **Post + module**, not a single global role string, since the same Post has different permission levels per module (see matrix).
- Citizen and internal Posts should render through **two separate app shells** (Citizen Portal vs. BDA Officer Console) sharing the same design system — reflected in `docs/03-FRONTEND-ARCHITECTURE.md` (next doc).
- Auditor is the simplest to mock: a single global "read-only" flag that hides all action buttons across every screen.

---

**Next doc:** `docs/02-INFORMATION-ARCHITECTURE.md` — nav tree per Post/identity, built directly from the "V/C/F/A" columns above.
