# Screen Flow Index — Master Table of Contents

**Purpose:** A single client-facing entry point into every flow diagram in the BDA Housing Management System. Each module's process — from a draft, through any configured approval, to its citizen- or officer-facing outcome — is diagrammed once in [`flows/`](flows/), sourced directly from that module's feature specs' Workflow sections. Start with the flagship diagram; use the table below to jump to any module.

**Sources reconciled:**
- `modules/0X-*/features/F*.md` — each feature's `### Workflow` line is the raw chain every diagram below was built from
- `docs/01-ROLES-AND-POSTS-MATRIX.md` — who can act at each step (Actors, per-diagram reading guides)
- `docs/02-INFORMATION-ARCHITECTURE.md` — which identity's nav surfaces which flow

---

## Start Here

**[00 — End-to-End Citizen Journey](flows/00-end-to-end-citizen-journey.md)** — registration → search → application → booking → payment → allotment → sale deed → registration → possession, with the cancellation and NOC side-branches. This is the one diagram that explains the whole system in a single picture; every module below is one segment of it.

## All 15 Modules

| # | Module | What it covers | Primary actors | Flow diagram |
|---|---|---|---|---|
| 01 | User & Role Management | Person → Post → Role, login, session, audit, segregation of duties | Super Admin, Auditor | [flows/01-user-role-management.md](flows/01-user-role-management.md) |
| 02 | Master Data & System Configuration | Masters, charge/document types, templates, approval-workflow config | Super Admin, Engineering Officer | [flows/02-master-data-system-configuration.md](flows/02-master-data-system-configuration.md) |
| 03 | Housing Project Management | Project draft → approval → publish → citizen visibility | Engineering Officer, Approver | [flows/03-housing-project-management.md](flows/03-housing-project-management.md) |
| 04 | Flats/Villas Inventory & Status | Unit register, pricing, documents, the full unit-status lifecycle | Engineering Officer, Approver | [flows/04-flats-villas-inventory-status.md](flows/04-flats-villas-inventory-status.md) |
| 05 | Housing Notification Management | Notification draft → approval → publish → active citizen visibility | Housing/Estate Officer, Approver | [flows/05-housing-notification-management.md](flows/05-housing-notification-management.md) |
| 06 | Citizen Registration Portal | OTP registration, profile, inventory search, ownership-isolated "My Housing" | Citizen | [flows/06-citizen-registration-portal.md](flows/06-citizen-registration-portal.md) |
| 07 | Application & First-Come Booking | Application → verification → approval → exclusive booking confirmation | Citizen, Housing/Estate Officer, Approver | [flows/07-application-first-come-booking.md](flows/07-application-first-come-booking.md) |
| 08 | Online Payment Management | Dues/ledger, checkout, receipts, reminders, Accounts reconciliation | Citizen, Accounts Officer | [flows/08-online-payment-management.md](flows/08-online-payment-management.md) |
| 09 | Allotment, Sale Deed, Registration & Possession | Allotment letter → draft deed → offline registration → possession handover | Housing/Estate, Registration, Possession Officers, Approver | [flows/09-allotment-sale-deed-registration-possession.md](flows/09-allotment-sale-deed-registration-possession.md) |
| 10 | Cancellation, Refund & Auto-Cancellation | Voluntary + automatic cancellation, refund processing, inventory release | Citizen, Housing/Estate, Accounts Officers, System | [flows/10-cancellation-refund-auto-cancellation.md](flows/10-cancellation-refund-auto-cancellation.md) |
| 11 | Bank Loan / NOC Management | NOC request → scrutiny → approval → issuance → reissue/withdraw | Citizen, Housing/Estate Officer | [flows/11-bank-loan-noc-management.md](flows/11-bank-loan-noc-management.md) |
| 12 | Notification Service | Cross-cutting SMS/email/in-app dispatch, OTP, delivery logging | System | [flows/12-notification-service.md](flows/12-notification-service.md) |
| 13 | API Integration Hub | Payment gateway, DigiLocker, Aadhaar eKYC connectors | System (no direct user) | [flows/13-api-integration-hub.md](flows/13-api-integration-hub.md) |
| 14 | Analytics Dashboards & Reports | Role-based dashboards, KPI drill-through, standard/financial reports, export | Super Admin, Engineering/Accounts Officers, Approver | [flows/14-analytics-dashboards-reports.md](flows/14-analytics-dashboards-reports.md) |
| 15 | Data Migration | Template validation, bulk import, trial/final reconciliation, cutover | Super Admin | [flows/15-data-migration.md](flows/15-data-migration.md) |

## Reading a Flow Diagram (for non-technical reviewers)

- **Boxes** are a state or screen. **Arrows** are what moves the process from one to the next.
- **Diamonds** are a decision point — the process branches based on an answer (e.g. "Approved?").
- **Dashed arrows** mark an optional or alternate path (e.g. a cancellation that can happen at more than one point in a journey), not the default route.
- Every diagram's **Reading guide** paragraph underneath it calls out the one or two things worth understanding about *why* the process branches where it does — read that even if you skim the diagram itself.

## Cross-Reference: Flow → Identity

Every module's flow diagram is gated by the same Post/permission model established in doc 01 and rendered as navigation in doc 02 — if you're reviewing a flow and want to know *who* is allowed to trigger a given step, the "Actors" line at the top of each flow file is drawn directly from that module's row in [`01-ROLES-AND-POSTS-MATRIX.md`](01-ROLES-AND-POSTS-MATRIX.md) §4.

---

**Next doc:** `docs/07-BUILD-SEQUENCE.md` — the module build order, from foundation through citizen-facing, officer core, and stub-only modules.
