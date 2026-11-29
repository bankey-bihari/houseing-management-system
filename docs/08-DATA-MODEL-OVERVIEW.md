# Data Model Overview — Identity Chain & Domain Entities

**Purpose:** The entities every other doc has been pointing at — the Person → Post → Role → Module identity chain (Module 01) and the core domain objects (Project, Unit, Application, Booking, Payment, Allotment, Sale Deed, Possession, Cancellation, Refund, NOC) that flow through the build sequence in [`07-BUILD-SEQUENCE.md`](07-BUILD-SEQUENCE.md). These are the types that back the fixtures in [`04-MOCK-DATA-STRATEGY.md`](04-MOCK-DATA-STRATEGY.md) and the flow diagrams in [`06-SCREEN-FLOW-INDEX.md`](06-SCREEN-FLOW-INDEX.md).

**Sources reconciled:** every entity's fields, statuses, and invariants below are pulled from its owning feature spec's **Inputs / Outputs / Business Rules / Calculations** sections — nothing here is invented; where a field is uncertain the spec is cited by ID.

---

## 1. Identity Chain (Module 01 + 06)

Authority flows `Person → Post → Role → Module access`, per `docs/01-ROLES-AND-POSTS-MATRIX.md` §1. Citizen is a parallel, separate chain — not a Post.

```mermaid
erDiagram
    PERSON ||--o{ PERSON_POST_MAPPING : holds
    POST ||--o{ PERSON_POST_MAPPING : "mapped by"
    POST }o--|| ROLE : "has exactly one"
    POST }o--o| POST : "reports to (manager)"
    CITIZEN ||--o{ CITIZEN_CREDENTIAL_LINK : authenticates

    PERSON {
        string id PK
        string name
        string employeeRef
        string mobile
        string email
        string status "active | inactive"
    }
    POST {
        string id PK
        string code
        string title
        string orgUnit
        string roleId FK
        string managerPostId FK "nullable, no cycles"
        boolean approvalLevelEligible
        string status "active | inactive"
    }
    PERSON_POST_MAPPING {
        string id PK
        string personId FK
        string postId FK
        date effectiveFrom
        date effectiveTo "nullable"
        boolean isPrimary
    }
    ROLE {
        string id PK
        string name
        string description
        string status "active | inactive"
    }
    CITIZEN {
        string id PK
        string name
        date dob
        string gender
        string aadhaarMasked
        string pan
        string mobile
        string email
        string status "pending-verification | verified"
    }
```

```ts
interface Role {
  id: string;
  name: string;
  // one row per module, mirrors docs/03-FRONTEND-ARCHITECTURE.md §5 MODULE_ACCESS
  permissions: { moduleId: string; badge: "F" | "C" | "A" | "V" }[];
  status: "active" | "inactive";
}
```

**Invariants (F01-001/002/003):**
- Permissions never attach to a `Person` directly — only a `Post`, via its one `Role`.
- A `Post` needs an *active* Role before any mapped Person gains access; approval worklists route to the **Post**, not the incumbent Person.
- `Post.managerPostId` must reference a different active Post; no cycles.
- Ending a `PERSON_POST_MAPPING` removes authority immediately; history is retained, not deleted.

**Citizen (F06-001)** is registered separately: OTP-verified mobile, Aadhaar/PAN handled under masking policy, one active portal identity per verified mobile. `CITIZEN_CREDENTIAL_LINK` (F01-005) is the audit-logged join back into Module 01's world when internal systems need to reference a citizen.

## 2. Core Domain Objects

### 2.1 Project & Unit (Modules 03, 04)

```ts
interface Project {
  id: string;                 // PRJ-xxxx
  name: string;
  type: string;                // Flats | Villas | ...
  location: { zone: string; city: string; phase?: string };
  layout?: string;
  unitCounts: { total: number };
  amenities: string[];
  status: "draft" | "pending-approval" | "published" | "archived";  // F03-003
}

interface Unit {
  id: string;                 // UNIT-xxxx
  projectId: string;           // FK -> Project
  unitNo: string;               // unique within project (F04-001)
  propertyType: string;
  locationHierarchy: string;
  areas: { carpet: number; builtUp: number; superBuiltUp?: number };
  parking?: string;
  facing?: string;
  constructionStatus: string;
  pricing: {
    basePrice: number;
    bookingAmount: number;
    gst: number;
    registrationCharge: number;
    maintenanceCharge: number;
    otherCharges: number;
  };
  status: UnitStatus;           // F04-004 lifecycle — see below
}

// F04-004: the single most important state machine in the system
type UnitStatus =
  | "draft" | "available" | "booked" | "payment-in-progress"
  | "allotted" | "registered" | "possessed"
  | "cancelled" | "refunded";
```
**Derived, never stored (F04-002 Calculations):** `totalCost = basePrice + gst + registrationCharge + maintenanceCharge + otherCharges`.

### 2.2 Application & Booking (Module 07)

```ts
interface Application {
  id: string;                 // APP-xxxx
  citizenId: string;
  unitId: string;
  channel: "online" | "officer-assisted";      // F07-001 / F07-002
  documents: DocumentRef[];
  status: "draft" | "submitted" | "verification-pending"
        | "clarification-requested" | "recommended"
        | "approved" | "rejected";              // F07-003
}
// Derived (F07-001): completenessPercentage from declarations + document checklist.

interface Booking {
  id: string;                 // BKG-xxxx
  applicationId: string;
  unitId: string;
  citizenId: string;
  bookingDate: string;          // ISO 8601
  balanceDuePeriodDays: number;  // default 90, configurable (F07-004)
  status: "pending-payment" | "confirmed" | "cancelled";
}
```
**Invariant (F07-004/005):** one active `Booking` per `Unit`; concurrent applicants resolve against a single authoritative availability check. **Derived:** `balanceDueDate = bookingDate + balanceDuePeriodDays`; `balanceOutstanding` from the ledger below.

### 2.3 Payments (Module 08)

```ts
interface PaymentDue {
  id: string;                 // due line, one per charge head
  bookingId: string;
  head: "booking-amount" | "gst" | "registration" | "maintenance" | "other";
  totalPayable: number;
  paidAmount: number;
  dueDate: string;
  status: "pending" | "partial" | "settled";     // F08-001
}

interface PaymentAttempt {
  id: string;                 // PAY-xxxx
  bookingId: string;
  dueId: string;
  amount: number;
  gatewayRef?: string;          // via Module 13
  status: "pending" | "success" | "failed" | "expired";  // F08-002
}
```
**Invariant (F08-002):** BHMS never marks a payment successful until Module 13's gateway callback confirms it; pending/failed never confirms a booking. **Derived (F08-001):** `outstandingBalance = totalPayable − paidAmount`, due-date ageing.

### 2.4 Allotment → Sale Deed → Registration → Possession (Module 09)

```ts
interface AllotmentLetter {
  id: string;
  bookingId: string;
  version: number;
  reissueReason?: string;
  status: "issued" | "reissued";                  // F09-001
}

interface SaleDeed {
  id: string;
  bookingId: string;
  allotmentId: string;
  version: number;
  measurements: Record<string, number>;
  status: "draft" | "under-review" | "approved" | "superseded";  // F09-002
  approvalHistory: ApprovalEvent[];
}

interface RegistrationRecord {
  id: string;
  saleDeedId: string;
  deedUploadRef: string;                            // offline registration stays offline
  status: "pending" | "validated" | "completed";     // F09-003
}

interface PossessionRecord {
  id: string;
  registrationId: string;
  possessionDate: string;
  acknowledgement: boolean;
  status: "pending" | "issued" | "handed-over";       // F09-004
}
```
**Invariant chain:** each stage gates the next — deed only after full payment (F09-002), possession only after configured full-payment + registration + readiness checks (F09-004). **Derived, never independently entered:** `SaleDeed.considerationAmount` and `AllotmentLetter`'s displayed total/paid/remaining always read from `Booking`/`PaymentDue` — "authoritative booking/ledger values" per F09-001/002. **Derived (F09-004):** `daysFromRegistrationToPossession`.

### 2.5 Cancellation & Refund (Module 10)

```ts
interface CancellationRequest {
  id: string;
  bookingId: string;
  trigger: "voluntary" | "auto-non-payment";        // F10-001 vs F10-003
  citizenReason?: string;
  status: "requested" | "approved" | "rejected";
  approvalHistory: ApprovalEvent[];
}

interface RefundCase {
  id: string;
  cancellationId: string;
  deductionPercent: number;      // default 10%, configurable (F10-002)
  eligiblePaidAmount: number;
  approvedAdjustments: number;
  status: "calculated" | "processing" | "completed" | "on-hold" | "rejected";
}
```
**Derived (F10-002 Calculations):**
```
deduction       = bookingAmount × deductionPercent
eligibleRefund  = eligiblePaidAmount − deduction − approvedAdjustments
```
Two independent producers create a `CancellationRequest` (see [`flows/10-cancellation-refund-auto-cancellation.md`](flows/10-cancellation-refund-auto-cancellation.md)): a citizen (`trigger: "voluntary"`, needs approval) or the System (`trigger: "auto-non-payment"`, needs only an eligibility check).

### 2.6 Bank Loan / NOC (Module 11)

```ts
interface NOCRequest {
  id: string;
  bookingId: string;
  citizenId: string;
  bankName: string;
  loanRef?: string;
  status: "draft" | "submitted" | "scrutiny-pending" | "under-approval"
        | "approved" | "rejected" | "sent-back" | "on-hold"
        | "issued" | "reissued" | "withdrawn";       // F11-001…004
}
```
**Invariant (F11-001):** a request must belong to the requesting citizen's own eligible booking, or be officer-created; a duplicate active request for the same bank + property is prevented or flagged.

### 2.7 Cross-cutting: Master Data & Notification

```ts
interface MasterRecord<T = unknown> {
  id: string;
  type: "housing-structure" | "charge-type" | "document-type"
      | "notification-template" | "system-parameter";  // Module 02
  value: T;
  status: "active" | "inactive";
}

interface Notification {
  id: string;
  recipientId: string;           // Person.id or Citizen.id
  recipientType: "person" | "citizen";
  channel: "in-app" | "sms" | "email";
  sourceModule: string;           // e.g. "07", "08"
  sourceRef: string;              // e.g. a Booking.id
  status: "queued" | "sent" | "delivered" | "failed" | "read" | "archived";  // Module 12
}
```

## 3. Full Entity Relationship Map

```mermaid
erDiagram
    PROJECT ||--o{ UNIT : contains
    UNIT ||--o{ APPLICATION : "applied for"
    CITIZEN ||--o{ APPLICATION : submits
    APPLICATION ||--o| BOOKING : confirms
    UNIT ||--o{ BOOKING : "reserved as"
    BOOKING ||--o{ PAYMENT_DUE : generates
    PAYMENT_DUE ||--o{ PAYMENT_ATTEMPT : "settled via"
    BOOKING ||--o| ALLOTMENT_LETTER : yields
    ALLOTMENT_LETTER ||--o| SALE_DEED : precedes
    SALE_DEED ||--o| REGISTRATION_RECORD : produces
    REGISTRATION_RECORD ||--o| POSSESSION_RECORD : produces
    BOOKING ||--o| CANCELLATION_REQUEST : "may enter"
    CANCELLATION_REQUEST ||--o| REFUND_CASE : produces
    BOOKING ||--o{ NOC_REQUEST : "may support"
    CITIZEN ||--o{ NOC_REQUEST : requests
    PERSON ||--o{ NOTIFICATION : receives
    CITIZEN ||--o{ NOTIFICATION : receives
```

This is the same graph the flagship flow diagram ([`flows/00-end-to-end-citizen-journey.md`](flows/00-end-to-end-citizen-journey.md)) walks node-by-node — that diagram is this ERD read as a sequence instead of a graph.

## 4. Derived-Field Convention

Every "Calculations" section across the feature specs (F04-002's `totalCost`, F07-004's `balanceDueDate`, F08-001's `outstandingBalance`, F09-004's `daysFromRegistrationToPossession`, F10-002's `eligibleRefund`...) describes a **pure function of stored fields, never a stored field itself**. One shared module holds all of them:

```ts
// src/domain/calculations.ts
export const totalCost = (u: Unit["pricing"]) =>
  u.basePrice + u.gst + u.registrationCharge + u.maintenanceCharge + u.otherCharges;

export const balanceDueDate = (b: Booking) =>
  addDays(b.bookingDate, b.balanceDuePeriodDays);

export const eligibleRefund = (r: RefundCase, bookingAmount: number) => {
  const deduction = bookingAmount * r.deductionPercent;
  return r.eligiblePaidAmount - deduction - r.approvedAdjustments;
};
```

Both `mockApi` gateways (doc 04) and the real HTTP gateways written later import from `src/domain/calculations.ts` — so a rule like "10% cancellation deduction" is defined exactly once and can't drift between the mock and the eventual production backend.

## 5. Traceability: Entity → Fixture → Flow

| Entity | Fixture file (doc 04) | Flow diagram (doc 06) | Owning features |
|---|---|---|---|
| `Person`, `Post`, `Role` | `01-user-role-management/*.json` | [flows/01-*](flows/01-user-role-management.md) | F01-001–003 |
| `Citizen` | `06-citizen-registration-portal/citizens.json` | [flows/06-*](flows/06-citizen-registration-portal.md) | F06-001, F06-004 |
| `Project` | `03-housing-project-management/projects.json` | [flows/03-*](flows/03-housing-project-management.md) | F03-001, F03-003 |
| `Unit` | `04-flats-villas-inventory-status/units.json` | [flows/04-*](flows/04-flats-villas-inventory-status.md) | F04-001, F04-004 |
| `Application`, `Booking` | `07-application-first-come-booking/{applications,bookings}.json` | [flows/07-*](flows/07-application-first-come-booking.md) | F07-001, F07-004 |
| `PaymentDue`, `PaymentAttempt` | `08-online-payment-management/payments.json` | [flows/08-*](flows/08-online-payment-management.md) | F08-001, F08-002 |
| `AllotmentLetter`, `SaleDeed`, `RegistrationRecord`, `PossessionRecord` | `09-allotment-.../allotments.json` | [flows/09-*](flows/09-allotment-sale-deed-registration-possession.md) | F09-001–004 |
| `CancellationRequest`, `RefundCase` | `10-cancellation-.../cancellations.json` | [flows/10-*](flows/10-cancellation-refund-auto-cancellation.md) | F10-001–003 |
| `NOCRequest` | `11-bank-loan-noc-management/nocRequests.json` | [flows/11-*](flows/11-bank-loan-noc-management.md) | F11-001 |
| `MasterRecord` | `02-master-data-system-configuration/*.json` | [flows/02-*](flows/02-master-data-system-configuration.md) | F02-001, F02-002, F02-005 |
| `Notification` | (in-memory, not fixture-seeded — generated by `mockApi` side effects) | [flows/12-*](flows/12-notification-service.md) | F12-001, F12-006 |

---

**Next doc:** `docs/09-USER-FLOWS.md` — every feature's User Journey section, visualized as a Mermaid flowchart per role.
