/**
 * Core domain entities — docs/08-DATA-MODEL-OVERVIEW.md.
 * Fields/status vocab are pulled from each owning feature spec (F0X-00Y),
 * cited inline. This file is intentionally the trimmed prototype subset,
 * not the exhaustive field list — extend per-module as real screens land.
 */

// ---- Identity chain (Module 01 / 06) ----------------------------------

export type PostName =
  | "superAdmin"
  | "engineeringOfficer"
  | "housingEstateOfficer"
  | "accountsOfficer"
  | "registrationOfficer"
  | "possessionOfficer";

export interface Person {
  id: string;
  name: string;
  employeeRef?: string;
  mobile: string;
  email: string;
  status: "active" | "inactive";
}

export interface Post {
  id: string;
  code: string;
  title: string;
  /** Identity-switcher linkage (auth/IdentityProvider) — only the 6 seeded posts set this; posts created via F01-003's Post form don't need one. */
  post?: PostName;
  orgUnit: string;
  roleId?: string; // F01-003 — Post-Role assignment
  managerPostId?: string;
  /** F01-003 — flags the Post as a valid target for approval-level routing (consumed by F02-004). */
  approvalLevelEligible: boolean;
  status: "active" | "inactive";
}

/** F01-002 — Role & Permission Sets. Attached to a Post (F01-003), never to a Person directly. */
export interface Role {
  id: string;
  name: string;
  // one row per module, mirrors docs/03-FRONTEND-ARCHITECTURE.md §5 MODULE_ACCESS
  permissions: { moduleId: string; badge: "F" | "C" | "A" | "V" }[];
  status: "active" | "inactive";
}

export interface PersonPostMapping {
  id: string;
  personId: string;
  postId: string;
  effectiveFrom: string;
  effectiveTo?: string;
  isPrimary: boolean;
}

/**
 * F01-007 — Segregation-of-Duties conflict rule. Declares a propose/approve
 * action pair that the same Role or Post may never both perform on one case;
 * evaluated at runtime against the acting Person's session Post/Role.
 */
export interface SodConflictRule {
  id: string;
  targetType: "role" | "post";
  targetId: string; // roleId when targetType is "role", postId when "post"
  process: string;
  proposeAction: string;
  approveAction: string;
  status: "active" | "inactive";
}

/**
 * F01-007 — one row per evaluated conflict: an attempted action that a
 * configured rule fired against, either blocked outright or let through as
 * an authorised exception. Immutable evidence — never edited through the UI.
 */
export interface SodViolationEvent {
  id: string;
  conflictRuleId: string;
  personId: string;
  postId: string;
  roleId?: string;
  process: string;
  action: string;
  conflictType: "role" | "post";
  outcome: "blocked" | "exception-approved";
  timestamp: string;
  /** Required when outcome is "exception-approved" (F01-007 validation). */
  exceptionReason?: string;
  exceptionApprovedBy?: string; // personId of the authorising approver
}

/** F01-005 — Citizen Credential Linkage. Links a verified Module 06 Citizen to the shared access-control record; profile capture stays in Module 06. */
export interface CredentialLinkage {
  id: string;
  citizenId: string;
  status: "linked" | "unlinked" | "exception";
  /** ISO date of the last link/unlink action. */
  linkageDate?: string;
  /** Administrator reason — required for an exception (e.g. duplicate mobile) or an override unlink. */
  reason?: string;
}

export type AccessAuditEventType = "login" | "logout" | "failed-auth" | "timeout" | "post-switch" | "privileged-access";

/** F01-006 — Login History & Access Audit. Records are non-editable; the register is a read-only view over this table. */
export interface AccessAuditEvent {
  id: string;
  personId: string;
  /** Post used for the session — absent when a failed login never reached post selection. */
  postId?: string;
  /** Role attached to that Post at the time of the event (F01-002/003). */
  roleId?: string;
  eventType: AccessAuditEventType;
  outcome: "success" | "failure";
  timestamp: string;
  /** IP/device/browser context captured with the event. */
  sourceContext: string;
  /** Free-text detail — e.g. failure reason or the post switched to/from. */
  detail?: string;
}

export interface Address {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface Citizen {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  status: "pending-verification" | "verified";
  /** Profile fields below back F07-001's applicant-details prefill (F06-002 profile). */
  guardianName?: string;
  dob?: string;
  gender?: "male" | "female" | "other";
  aadhaar?: string;
  pan?: string;
  address?: Address;
}

// ---- Master Data (Module 02) -------------------------------------------

/**
 * F02-001/F02-002 — the seven master registers the Phase-3 stub collapses
 * into one generic browser (docs/07-BUILD-SEQUENCE.md Phase 3): housing
 * structure masters (layout, property type, BHK, facing, amenity) plus
 * charges/document-type masters (charge head, document type).
 */
export type MasterType = "layout" | "property-type" | "bhk" | "facing" | "amenity" | "charge-head" | "document-type";

export type ChargeApplicability = "per-unit" | "per-project";
export type ChargeAmountBasis = "fixed-amount" | "percentage-of-base-price";

/**
 * F02-005 — one configured value in a master register. `parentId` links a
 * dependent value to its parent within the same `masterType` (F02-001's
 * "hierarchy selections must be valid", e.g. a BHK value scoped to a
 * property type) — absent for masters with no hierarchy. `applicability`/
 * `amountBasis` are F02-002 fields set only on `charge-head` rows;
 * `required` is set only on `document-type` rows.
 */
export interface MasterValue {
  id: string;
  masterType: MasterType;
  code: string;
  value: string;
  description?: string;
  parentId?: string;
  status: "active" | "inactive";
  /** F02-002 — charge-head only. */
  applicability?: ChargeApplicability;
  /** F02-002 — charge-head only. */
  amountBasis?: ChargeAmountBasis;
  /** F02-002 — document-type only: whether the document is required by the owning business process. */
  required?: boolean;
}

export type NotificationChannel = "sms" | "email" | "portal";

export type NotificationEvent =
  | "booking-confirmed"
  | "payment-received"
  | "balance-due-reminder"
  | "booking-cancelled"
  | "registration-scheduled";

/**
 * F02-003 — one version of a channel+event notification template.
 * `lineageId` groups every version of "the same" template (first version's
 * `id` doubles as its `lineageId`, mirrors `ProjectDocument`'s pattern
 * below); highest `version` per `lineageId` is current, derived at
 * render/query time, never stored. Workflow: `draft` → validate → `active`;
 * at most one row across all lineages may be `active` for a given
 * channel+event pair at a time (F02-003 "unique active template per
 * event/channel"). Editing a `draft` mutates it in place; editing an
 * `active`/`inactive` row spins off a new draft version instead.
 */
export interface NotificationTemplate {
  id: string;
  lineageId: string;
  version: number;
  channel: NotificationChannel;
  event: NotificationEvent;
  /** Required for email/portal; unused for sms. */
  subject?: string;
  body: string;
  status: "draft" | "active" | "inactive";
  updatedBy: string;
  updatedAt: string;
}

/**
 * F02-004 — the housing processes that can be routed through a configured
 * multi-level approval definition. Only `project-publish` (Project),
 * `unit-change-request` (UnitChangeRequest), and `noc` (NocRequest) have a
 * real `assignedApproverLevel` field consuming configured-level routing so
 * far; `application-booking` and `notification-publish` are catalog entries
 * with no consumer yet, same as F02-003's `auto-cancel-days` parameter.
 */
export type ApprovalProcessType =
  | "project-publish"
  | "application-booking"
  | "notification-publish"
  | "unit-change-request"
  | "cancellation"
  | "noc";

export type ApprovalActionType = "Approve" | "Reject" | "Send Back" | "Hold" | "Reassign" | "Delegate" | "Request Clarification";

/**
 * F02-004 — one ordered level of a workflow definition. `level` is the
 * level's position (1-based, derived from array order — never independently
 * editable, so "no duplicate sequence" (Validations) holds by construction).
 * `postIds` are the eligible Posts at this level (F01-003 Posts with
 * `approvalLevelEligible: true`, one or more required); the incumbent
 * Person on the mapped Post acts at runtime (F01-001).
 */
export interface ApprovalWorkflowLevel {
  level: number;
  postIds: string[];
}

/**
 * F02-004 — a multi-level approval definition for one `processType`.
 * `actions` is the single allowed action set shared by every level
 * (Validations: "action set required", Inputs: "action set" — not modeled
 * per-level). Business Rule "only one active definition per process type":
 * activating a definition deactivates any other row sharing its
 * `processType` that's currently active.
 */
export interface ApprovalWorkflowDefinition {
  id: string;
  processType: ApprovalProcessType;
  levels: ApprovalWorkflowLevel[];
  actions: ApprovalActionType[];
  status: "draft" | "active" | "inactive";
  updatedBy: string;
  updatedAt: string;
}

// ---- Project & Unit (Modules 03, 04) ----------------------------------

/** F03-003 — one publish/unpublish action recorded against a project's citizen-visibility flag. */
export interface ProjectPublishHistoryEntry {
  id: string;
  action: "Published" | "Unpublished";
  actor: string;
  at: string;
  remarks?: string;
}

/** F03-003 — one submit/approve/reject/send-back/hold/reassign/delegate entry in a project's approval worklist. */
export interface ProjectApprovalHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

export type ProjectDocumentType = "photograph" | "brochure" | "layout-plan" | "supporting-document";

/** F03-002 — one download of a project document/media item, for the audit trail. */
export interface ProjectDocumentDownload {
  id: string;
  downloadedAt: string;
  downloadedBy: string;
}

/**
 * F03-002 — one uploaded version of a project document/media item.
 * `lineageId` groups every version of "the same" document (first version's
 * `id` doubles as its `lineageId`); the highest `version` per `lineageId` is
 * current, all others superseded — derived at render/query time, never
 * stored as a flag, per CLAUDE.md's "derived fields are never stored."
 */
export interface ProjectDocument {
  id: string;
  lineageId: string;
  projectId: string;
  documentType: ProjectDocumentType;
  title: string;
  description?: string;
  fileName: string;
  fileSize: number;
  version: number;
  replacementReason?: string;
  uploadedBy: string;
  uploadedAt: string;
  downloads: ProjectDocumentDownload[];
}

export interface Project {
  id: string;
  name: string;
  type: string;
  location: { zone: string; city: string; phase?: string };
  layout?: string;
  unitCounts: { total: number };
  amenities: string[];
  bookingWindow?: { opensAt: string; closesAt: string };
  completionDate?: string;
  /** F03-002 — photographs, brochures, layout plans, supporting documents; empty until the first upload. */
  documents: ProjectDocument[];
  /**
   * F03-003 approval workflow: draft -> pending-approval -> approved, with
   * reject/send-back returning to draft. "approved" is a distinct
   * prerequisite state, checked by ProjectPublishControl.publish() before it
   * moves a project on to "published"; "archived" remains reachable only via
   * unpublish from "published".
   */
  status: "draft" | "pending-approval" | "approved" | "published" | "archived"; // F03-003
  /** F03-003 "configured-level routing" — mirrors NocRequest.assignedApproverLevel. Set on submit, changed only by Delegate. */
  assignedApproverLevel?: number;
  /** F03-003 Reassign target — free-text label, same simplification as Module 11's NOC worklist. */
  assignedTo?: string;
  /** F03-003 — submit/approve/reject/send-back/hold/reassign/delegate audit trail; empty until the first submit. */
  history: ProjectApprovalHistoryEntry[];
  /** F03-003 — publish/unpublish audit trail; empty until the first publish action. */
  publishHistory: ProjectPublishHistoryEntry[];
}

export type UnitStatus = // F04-004
  | "draft"
  | "available"
  | "booked"
  | "payment-in-progress"
  | "allotted"
  | "registered"
  | "possessed"
  | "cancelled"
  | "refunded";

/** Room counts + parking — F06-003 Unit Detail's "Layout" block. */
export interface UnitLayout {
  bedrooms: number;
  bathrooms: number;
  balconies: number;
  parking: "Covered" | "Open" | "None";
}

export type UnitDocumentType = "floor-plan" | "photograph" | "drawing" | "brochure" | "supporting-document";

/** F04-003 — one download of a unit document/media item, for the audit trail. */
export interface UnitDocumentDownload {
  id: string;
  downloadedAt: string;
  downloadedBy: string;
}

/**
 * F04-003 — one uploaded version of a unit document/media item. Mirrors
 * `ProjectDocument`'s versioning shape: `lineageId` groups every version of
 * "the same" document (first version's `id` doubles as its `lineageId`);
 * the highest `version` per `lineageId` is current, all others superseded —
 * derived at render/query time, never stored as a flag.
 */
export interface UnitDocument {
  id: string;
  lineageId: string;
  unitId: string;
  documentType: UnitDocumentType;
  title: string;
  description?: string;
  fileName: string;
  fileSize: number;
  version: number;
  replacementReason?: string;
  uploadedBy: string;
  uploadedAt: string;
  downloads: UnitDocumentDownload[];
}

/**
 * F04-004 — one manual status-override action recorded against a unit.
 * Automatic transitions (booking confirmation, cancellation release, etc.)
 * are derived at render time from their owning module's own records
 * (Booking, ReleaseCase, ...) instead of being duplicated here — this array
 * only holds the "authorised manual action" the spec's Inputs call out,
 * with `remarks` mandatory per its Validations ("reason required for
 * authorised override").
 */
export interface UnitStatusOverrideEntry {
  id: string;
  from: UnitStatus;
  to: UnitStatus;
  actor: string;
  at: string;
  remarks: string;
}

export interface Unit {
  id: string;
  projectId: string;
  unitNo: string;
  propertyType: string;
  areas: { carpet: number; builtUp: number };
  facing?: string;
  constructionStatus: string;
  /** Flats only — undefined for standalone villas (F06-003's Select Property picker). */
  tower?: string;
  floor?: number;
  /** 1-8, reading position on the floor plate grid — authored layout, not derived. */
  positionOnFloor?: number;
  layout: UnitLayout;
  /** In-unit fit-out/features — separate from `Project.amenities`, which covers society-level facilities. */
  amenities: string[];
  pricing: {
    basePrice: number;
    bookingAmount: number;
    gst: number;
    registrationCharge: number;
    maintenanceCharge: number;
    otherCharges: number;
  };
  status: UnitStatus;
  /** ISO date this unit was listed/published — drives F06-003's "newly added" sort. */
  listedDate: string;
  /** F04-003 — floor plans, photographs, drawings, brochures, supporting files; empty until the first upload. */
  documents: UnitDocument[];
  /** F04-004 — manual status-override audit trail; empty until the first override action. */
  statusOverrides: UnitStatusOverrideEntry[];
}

export type ParkingSlotStatus = "available" | "booked";

/**
 * Ground-floor parking add-on — a standalone pool, not a `Unit` variant
 * (no bedrooms/pricing-breakdown shape applies). One pool per tower for
 * flat projects; `tower` is undefined for villa projects, which have no
 * `Unit.tower` to group by, giving them one project-wide pool instead.
 */
export interface ParkingSlot {
  id: string;
  projectId: string;
  tower?: string;
  slotNo: string; // "P-01".."P-20"
  price: number;
  status: ParkingSlotStatus;
}

/**
 * F04-005 — "pending" is the active approval-queue state; approving moves to
 * "approved" (unit untouched) and a separate, explicit release moves it on
 * to "released" (unit patched with `after`) — a deliberate two-step
 * approve-then-release, not auto-release on approve, so a rejected/sent-back/
 * held request never touches published data. "on-hold" pauses a pending
 * request outside the active queue until a fresh decision is made on it.
 */
export type UnitChangeRequestStatus = "pending" | "approved" | "released" | "rejected" | "sent-back" | "on-hold";

/** F04-005 — one submit/approve/reject/send-back/hold/release/reassign/delegate entry in a change request's history. */
export interface UnitChangeRequestHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/**
 * F04-005 — a proposed change to a published unit's details/pricing/media,
 * pending configured approval. Kept as its own table (not nested on `Unit`)
 * so the Change Approval Worklist can list pending requests across all
 * units the same way `ProjectApprovalWorklist` lists projects by status.
 * `before`/`after` only carry the fields the officer actually changed —
 * both partials share the same key set. Release applies `after` verbatim
 * onto the `Unit` record (`unitsGateway.update`) once approved.
 */
export interface UnitChangeRequest {
  id: string;
  unitId: string;
  requestedBy: string;
  requestedAt: string;
  reason: string;
  before: Partial<Unit>;
  after: Partial<Unit>;
  supportingDocuments: UnitDocument[];
  status: UnitChangeRequestStatus;
  /** F02-004 "configured-level routing" — mirrors `Project.assignedApproverLevel`. */
  assignedApproverLevel?: number;
  /** F02-004 Reassign target — free-text label, same simplification as Module 03/11. */
  assignedTo?: string;
  history: UnitChangeRequestHistoryEntry[];
}

// ---- Application & Booking (Module 07) --------------------------------

export interface ApplicantDetails {
  fullName: string;
  guardianName?: string;
  dob?: string;
  gender?: "male" | "female" | "other";
  mobile: string;
  email?: string;
  aadhaar?: string;
  pan?: string;
  address: Address;
}

export interface NomineeDetails {
  name: string;
  relation: string;
  dob?: string;
}

export interface ApplicationDocument {
  /** Stable document-type key, e.g. "identity-proof" — F07-001's document checklist. */
  type: string;
  label: string;
  required: boolean;
  status: "pending" | "uploaded";
  fileName?: string;
}

export interface ApplicationDeclarations {
  informationTrue: boolean;
  noOtherActiveApplication: boolean;
  termsAccepted: boolean;
}

export interface Application {
  id: string;
  citizenId: string;
  unitId: string;
  channel: "online" | "officer-assisted";
  status:
    | "draft"
    | "submitted"
    | "verification-pending"
    | "clarification-requested"
    | "recommended"
    | "approved"
    | "rejected";
  /** Step 1's Regular vs Home Loan choice — the loan itself is Module 11's concern. */
  financingMode?: "regular" | "home-loan";
  /** F07-002 — optional ground-floor parking slots picked alongside the unit; empty/absent means no parking was selected. */
  parkingSlotIds?: string[];
  applicant?: ApplicantDetails;
  nominee?: NomineeDetails;
  documents: ApplicationDocument[];
  declarations: ApplicationDeclarations;
  /** F07-002 — capturing officer's identity label; undefined for channel "online". */
  enteredBy?: string;
  /** F07-002 — free-text operator remarks captured at assisted entry. */
  operatorRemarks?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  applicationId: string;
  unitId: string;
  citizenId: string;
  bookingDate: string;
  balanceDuePeriodDays: number; // default 90 — F07-004
  status: "pending-payment" | "confirmed" | "cancelled";
  /** Snapshot of the parking slots paid for at booking time — mirrors how `bookingAmount` gets frozen into `PaymentDue` rather than re-derived from `Application` later. */
  parkingSlotIds?: string[];
}

/** F07-005 — one application's attempt to book a unit at contention time. */
export interface BookingContentionEvent {
  id: string;
  unitId: string;
  applicationId: string;
  citizenId: string;
  /** Set only on the attempt that won — the resulting active booking. */
  bookingId?: string;
  paymentRef: string;
  attemptedAt: string;
  /** "booked" / "unavailable" are self-resolving audit rows; only a duplicate-payment/booking exception needs officer resolution. */
  outcome: "booked" | "unavailable" | "duplicate-payment-exception";
  resolution?: {
    status: "resolved" | "unresolved";
    notes?: string;
    resolvedBy?: string;
    resolvedAt?: string;
  };
}

/** F07-006 — one release or reissue of a booking's confirmation artefact. Original issue is immutable; a reissue appends, never replaces. */
export interface BookingConfirmationIssue {
  id: string;
  type: "original" | "reissue";
  issuedAt: string;
  issuedBy: string;
  /** Required for a reissue (F07-006 validation) — absent on the original issue. */
  reason?: string;
}

/** F07-006 — the confirmation artefact tied 1:1 to a confirmed Booking. Created not-released alongside the booking; "released" once the original copy is issued. */
export interface BookingConfirmationDocument {
  id: string;
  bookingId: string;
  status: "not-released" | "released";
  history: BookingConfirmationIssue[];
}

// ---- Payments (Module 08) ----------------------------------------------

export interface PaymentDue {
  id: string;
  bookingId: string;
  head: "booking-amount" | "gst" | "registration" | "maintenance" | "other";
  totalPayable: number;
  paidAmount: number;
  dueDate: string;
  status: "pending" | "partial" | "settled";
}

/** F08-002 — one checkout attempt against a due. `method` records step 4's
 * half/full/bank-loan choice, which `financingMode` on the application drove. */
export interface PaymentAttempt {
  id: string;
  bookingId: string;
  dueId: string;
  amount: number;
  method: "full" | "half" | "bank-loan";
  gatewayRef?: string;
  status: "pending" | "success" | "failed";
  /** Bank-loan method only — captured so the confirmation screen and later Module 11 NOC request can reference it. */
  bankName?: string;
  loanAmount?: number;
  /** Checkout-initiated timestamp — F08-002's "attempt ageing" calculation and F08-003's history date; always set, unlike `settledAt`. */
  initiatedAt: string;
  /** Set the moment `status` becomes "success" — F08-003's receipt issue date; absent while pending/failed. */
  settledAt?: string;
  /** F08-003 — download/reprint audit trail. First entry is the issue, every one after is a reprint; only ever appended, never rewritten (receipts are immutable once issued). */
  receiptHistory?: PaymentReceiptEvent[];
}

/** F08-003 — one receipt view/download against a settled PaymentAttempt. */
export interface PaymentReceiptEvent {
  id: string;
  type: "issue" | "reprint";
  downloadedAt: string;
  downloadedBy: string;
}

/** F08-004 — one reminder-stage trigger for a due, queued for Module 12 delivery. `stage` is a `ReminderStage.id` (domain/calculations.ts) — never duplicated per due+stage once "sent" (Business Rule). */
export interface PaymentReminderEvent {
  id: string;
  dueId: string;
  bookingId: string;
  stage: string;
  status: "sent" | "failed" | "suppressed";
  triggeredAt: string;
  /** Required for "failed" (delivery error) and "suppressed" (why it was withheld) — absent for "sent". */
  reason?: string;
}

/**
 * F08-005 — Accounts' recorded disposition on a reconciliation exception.
 * Match status itself (matched/unmatched/duplicate/pending) is always
 * recomputed from `paymentAttempts`/`paymentDues`, never stored; this is
 * only the human resolution trail layered on top — "exceptions require
 * recorded resolution action" (Business Rule).
 */
export interface ReconciliationDisposition {
  id: string;
  attemptId: string;
  status: "open" | "monitoring" | "resolved";
  owner?: string;
  notes: string;
  updatedAt: string;
  updatedBy: string;
}

// ---- Allotment, Sale Deed, Registration & Possession (Module 09) ------

/** F09-001 — one issue or reissue of a booking's allotment letter; "one current letter version is released" (Business Rule), so the latest row by `version` is the current one. */
export interface AllotmentLetter {
  id: string;
  bookingId: string;
  version: number;
  status: "issued" | "reissued";
  issuedAt: string;
  issuedBy: string;
  /** Required for a reissue (F09-001 validation) — absent on the original issue. */
  reissueReason?: string;
}

/** F09-002 — one action taken on a SaleDeed's review/approval routing (reviewed, revised, approved, or rejected). */
export interface ApprovalEvent {
  id: string;
  action: "submitted" | "reviewed" | "revised" | "approved" | "rejected";
  actor: string;
  at: string;
  /** Review/rejection remarks (F09-002 Inputs) — absent on a plain "submitted"/"approved" event. */
  remarks?: string;
}

/**
 * F09-002 — one draft sale deed version for a booking. "Revised versions
 * never overwrite approved/superseded history" (Business Rule) — every
 * revision is a new row with an incremented `version`, never a mutation of
 * an existing one; the latest `approved` row is the one released for
 * offline registration (F09-003).
 */
export interface SaleDeed {
  id: string;
  bookingId: string;
  allotmentId: string;
  version: number;
  measurements: Record<string, number>;
  status: "draft" | "under-review" | "approved" | "superseded";
  approvalHistory: ApprovalEvent[];
}

/**
 * F09-003 — offline registration outcome recorded against an approved
 * SaleDeed. "BHMS records only the completed outcome" (Business Rule) — the
 * particulars fields are populated by the (not yet built) capture/upload
 * screen, so they're optional here; a row's mere existence is what removes
 * its booking from the Registration Worklist's "pending" list.
 */
export interface RegistrationRecord {
  id: string;
  bookingId: string;
  deedId: string;
  status: "pending" | "completed";
  registrationNumber?: string;
  registrationDate?: string;
  documentNumber?: string;
  bookNumber?: string;
  sroName?: string;
  stampDuty?: number;
  registrationCharges?: number;
  registeredDeedUrl?: string;
  remarks?: string;
  citizenReleased?: boolean;
  /** When `status` flipped to "completed" — F09-004's "days from registration completion to possession" measures from here. */
  completedAt?: string;
}

/**
 * F09-004 — possession handover outcome recorded against a completed
 * RegistrationRecord. "One current completed possession record applies per
 * allotment" (Business Rule) — like RegistrationRecord, the particulars are
 * populated by the (not yet built) readiness/letter/handover capture screen,
 * so they're optional here; a row's existence removes its booking from the
 * Possession Worklist's "pending" list.
 */
export interface PossessionRecord {
  id: string;
  bookingId: string;
  registrationRecordId: string;
  status: "pending" | "completed";
  /** Manual readiness-checklist item id → checked, per BDA's handover checklist (F09-004 Assumptions — no separate checklist-config screen). */
  readinessChecklist?: Record<string, boolean>;
  possessionLetterNumber?: string;
  /** When the possession letter was issued — the workflow's midpoint between "readiness reviewed" and "handover acknowledged". */
  possessionLetterIssuedAt?: string;
  possessionDate?: string;
  acknowledgementUrl?: string;
  remarks?: string;
  citizenReleased?: boolean;
  completedAt?: string;
}

// ---- Bank Loan / NOC Management (Module 11) -----------------------------

/** F11-001 through F11-004's document checklist entry — separate document set from Module 07's `ApplicationDocument` (loan/bank paperwork, not applicant KYC). */
export interface NocDocument {
  type: string;
  label: string;
  required: boolean;
  status: "pending" | "uploaded";
  fileName?: string;
}

/** F11-002 through F11-004 — one action recorded against a NOC case's immutable history (Outputs: "case history entry"; roles-in-module: reissue "always preserves the prior issuance record"). */
export interface NocCaseHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/** F11-002 — one NOC Desk scrutiny finding ("Required scrutiny findings" validation). */
export interface NocScrutinyChecklistItem {
  key: string;
  label: string;
  checked: boolean;
}

/**
 * F11-001 — a bank/loan NOC case tied to one eligible Booking (module's
 * `screens.md` notes it is "a self-contained side-branch off an existing
 * Application/Booking (Module 07)" with no dependency on Module 09's
 * AllotmentLetter). Applicant and property particulars are never duplicated
 * here — they're always read through `bookingId` -> Application/Unit, per
 * CLAUDE.md's "derived fields are never stored." Status carries the full
 * F11-001..004 lifecycle union so later features don't need a migration;
 * F11-001 itself only produces "draft" | "submitted" | "scrutiny-pending".
 */
export interface NocRequest {
  id: string;
  bookingId: string;
  citizenId: string;
  channel: "online" | "officer-assisted";
  status:
    | "draft"
    | "submitted"
    | "scrutiny-pending"
    | "under-approval"
    | "approved"
    | "rejected"
    | "sent-back"
    | "on-hold"
    | "issued"
    | "reissued"
    | "withdrawn";
  bankName: string;
  loanRef?: string;
  documents: NocDocument[];
  /** F11-002 — NOC Desk's scrutiny checklist against this case; unchecked template until scrutiny begins. */
  scrutinyChecklist: NocScrutinyChecklistItem[];
  /**
   * F11-002 "configured-level routing" — which approval level currently owns
   * the decision. Set to 1 the moment scrutiny routes the case for approval;
   * changed only by a Delegate action. Matched against the acting identity's
   * `approverFor` entry (IdentityProvider) — "only configured approvers may
   * act at their assigned level" (Business Rule).
   */
  assignedApproverLevel?: number;
  /** F11-002 Reassign target — free-text label (no per-level approver roster exists in this prototype). */
  assignedTo?: string;
  history: NocCaseHistoryEntry[];
  /** F11-001 — capturing officer's identity label; undefined for channel "online". */
  enteredBy?: string;
  remarks?: string;
  /** F11-003/F11-004 — every issuance against this case, oldest first; the highest `version` is the current valid copy, all others are superseded. Absent until the first issuance. */
  issuances?: NocIssuance[];
  createdAt: string;
  updatedAt: string;
}

/**
 * F11-003 — one numbered NOC letter issuance against a case. F11-004's
 * reissue business rule ("preserves the prior issuance record and identifies
 * the current valid issued copy") means reissue always appends a new entry
 * with `version` incremented rather than mutating the previous one.
 */
export interface NocIssuance {
  id: string;
  nocNumber: string;
  version: number;
  issuedAt: string;
  issuedBy: string;
  templateVersion: string;
  /** F11-003 Security — "watermarked/traceable downloads where configured"; every citizen/officer download of this issuance is appended here, never rewritten. */
  downloads: NocDownloadEvent[];
}

/** F11-003 — one download of an issued NOC letter. */
export interface NocDownloadEvent {
  id: string;
  downloadedAt: string;
  downloadedBy: string;
}

// ---- Cancellation, Refund & Auto-Cancellation (Module 10) --------------

/** F10-001 — one supporting document attached to a cancellation request; citizen-provided evidence, not a fixed checklist like Module 07/11's document types. */
export interface CancellationDocument {
  id: string;
  name: string;
  size: number;
}

/** F10-001 — one entry in a cancellation request's immutable audit trail; also drives the citizen-facing status tracker. */
export interface CancellationHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/**
 * F10-001 — a citizen's voluntary cancellation request against one Booking.
 * "Cancelled booking retains history and does not erase prior payment/letter
 * records" (Business Rule) — so this is its own row, never a mutation of the
 * Booking itself; only an approved request would flip the linked Booking's
 * status to "cancelled" (F10-002/F10-004, not built here). Status vocabulary
 * follows the spec's workflow: submitted -> under-review -> under-approval ->
 * approved/rejected, plus "sent-back"/"on-hold" for the officer/approver
 * adverse actions required by F10-001's Validations ("mandatory remarks for
 * reject/send-back/hold").
 */
export interface CancellationRequest {
  id: string;
  bookingId: string;
  citizenId: string;
  reason: string;
  documents: CancellationDocument[];
  status: "submitted" | "under-review" | "under-approval" | "approved" | "rejected" | "sent-back" | "on-hold";
  history: CancellationHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

/** F10-002 — one entry in a refund case's audit trail; also drives its citizen-visible status tracker. */
export interface RefundHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/**
 * F10-002 — the refund case created automatically once a CancellationRequest
 * is approved ("Cancellation approved → refund case created" — Workflow).
 * `eligiblePaidAmount` is the sum of the booking's recorded `PaymentDue.paidAmount`;
 * `deductionPercent` applies against the unit's `pricing.bookingAmount`
 * (Calculations: "Deduction = applicable booking amount × configured
 * deduction percentage") — it's a snapshot of Module 02's system parameter
 * at calculation time, not re-read live, so a later parameter change doesn't
 * silently reprice an in-flight case. `approvedAdjustments`/`adjustmentReason`
 * are Accounts' authorised manual adjustment (Validations: "authorised
 * adjustment"). `refundRef`/`completedAt` are required before "completed"
 * (Validations: "required reference/date for completion").
 */
export interface RefundCase {
  id: string;
  cancellationId: string;
  bookingId: string;
  deductionPercent: number;
  eligiblePaidAmount: number;
  approvedAdjustments: number;
  adjustmentReason?: string;
  refundRef?: string;
  completedAt?: string;
  status: "calculated" | "processing" | "completed" | "on-hold" | "rejected";
  history: RefundHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

/** F10-004 — one entry in an inventory-release case's immutable audit trail. */
export interface ReleaseHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/**
 * F10-004 — the cancellation-to-inventory handoff for an approved
 * CancellationRequest. "Release occurs once per cancelled booking" (Business
 * Rule) — at most one row per `cancellationId`, created only once a release
 * is first attempted; an approved cancellation with no matching row here is
 * still "pending" and is derived live by the gateway, never stored as its own
 * status. A successful release flips the linked Booking to "cancelled" and
 * the Unit to "available" (F04-004 handoff) and stamps the portal-refresh and
 * notification timestamps ("citizen/internal notice event generation" —
 * Functional Capabilities); a failed handoff instead records `status:
 * "exception"` with `exceptionReason` and leaves the Booking/Unit untouched
 * so a Retry can reattempt the same transition ("visible exception recovery"
 * — NFR).
 */
export interface ReleaseCase {
  id: string;
  cancellationId: string;
  bookingId: string;
  unitId: string;
  status: "released" | "exception";
  exceptionReason?: string;
  portalRefreshedAt?: string;
  citizenNotifiedAt?: string;
  internalNotifiedAt?: string;
  history: ReleaseHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

// ---- Housing Notification (Module 05) ----------------------------------

export type NotificationStatus = "draft" | "submitted" | "published" | "withdrawn"; // F05-001

/** F05-001/F05-002 — one submit/publish/withdraw action in a notification's workflow. */
export interface NotificationHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

export type NotificationChangeAction = "extend" | "modify" | "withdraw"; // F05-002
export type NotificationChangeStatus = "pending-approval" | "approved" | "rejected"; // F05-002

/** F05-002 — content revision applied only once a change request is approved (extend/modify). */
export type NotificationRevisedContent = Partial<
  Pick<
    Notification,
    "title" | "priceSummary" | "bookingAmount" | "requiredDocuments" | "paymentSchedule" | "cancellationRefundPolicy" | "termsAndConditions"
  >
>;

/**
 * F05-002 — one propose→approve/reject cycle against a published
 * notification: an extension (revised booking window), a content
 * modification, or a withdrawal, each carrying a mandatory reason.
 * Appended to `Notification.changeHistory` and never mutated once decided —
 * the NFR's "immutable change history" and the Change/Withdrawal Register's
 * source of truth.
 */
export interface NotificationChangeRequest {
  id: string;
  action: NotificationChangeAction;
  status: NotificationChangeStatus;
  reason: string;
  revisedBookingWindow?: { opensAt: string; closesAt: string };
  revisedContent?: NotificationRevisedContent;
  requestedBy: string;
  requestedAt: string;
  decidedBy?: string;
  decidedAt?: string;
  decisionRemarks?: string;
}

/**
 * F05-001 — a public booking notification for an approved/published
 * housing project, covering a named subset of its units. Price/policy
 * content is authored on the notification itself rather than read live off
 * `Unit.pricing` — "notification-specific terms and citizen-required-
 * document information embedded in the notification" (Documents) makes a
 * notification a stable, point-in-time snapshot, not a live inventory view.
 */
export interface Notification {
  id: string;
  projectId: string;
  unitIds: string[];
  title: string;
  status: NotificationStatus;
  bookingWindow: { opensAt: string; closesAt: string };
  priceSummary: string;
  bookingAmount: number;
  requiredDocuments: string[];
  paymentSchedule: string;
  cancellationRefundPolicy: string;
  termsAndConditions: string;
  /** F05-001 draft/submit/publish audit trail; empty until the first submit. */
  history: NotificationHistoryEntry[];
  /** F05-002 — extend/modify/withdraw change requests, oldest first; empty until the first proposal. */
  changeHistory: NotificationChangeRequest[];
  createdAt: string;
  updatedAt: string;
}

// ---- In-App Notification Inbox (Module 12) ------------------------------

export type InAppNotificationRecipientKind = "role" | "citizen";

/**
 * F12-001 — one persistent portal notification. The owning source process
 * resolves the recipient into exactly one of "role" (every officer identity
 * matching `recipientRole`, e.g. every Engineering Officer) or "citizen"
 * (one citizen, ownership-isolated per F06-004) — never both.
 * `sourceHref` is pre-resolved into the recipient's own shell (console for
 * a role recipient, portal for a citizen) so NotificationInbox never needs
 * cross-shell routing logic to render its "source link".
 */
export interface InAppNotification {
  id: string;
  recipientKind: InAppNotificationRecipientKind;
  /** Set only when `recipientKind` is "role" — an `IdentityKind` value (auth/permissions.config); kept as a plain string so domain/types stays independent of the auth layer. */
  recipientRole?: string;
  /** Set only when `recipientKind` is "citizen". */
  recipientCitizenId?: string;
  sourceModule: string;
  sourceHref: string;
  templateRef: string;
  title: string;
  message: string;
  status: "unread" | "read";
  createdAt: string;
  /** Set the moment `status` becomes "read" — absent while unread. */
  readAt?: string;
}

/**
 * F12-001 "permitted preference controls" — one owner's (role or citizen)
 * per-channel opt-in for one permitted notification event category (Module
 * 02's `NotificationEvent` vocabulary, F02-003 — the same events a
 * template exists for). "Portal alerts do not replace mandatory SMS/email
 * alerts" (Business Rule) — this only controls the optional channels
 * layered on top of a mandatory dispatch, never suppresses it outright.
 * Absent = default (all channels on) until the owner's first change.
 */
export interface NotificationPreference {
  id: string;
  ownerKind: InAppNotificationRecipientKind;
  /** Set only when `ownerKind` is "role" — an `IdentityKind` value. */
  ownerRole?: string;
  /** Set only when `ownerKind` is "citizen". */
  ownerCitizenId?: string;
  event: NotificationEvent;
  channels: { sms: boolean; email: boolean; inApp: boolean };
  updatedAt: string;
}

// ---- Notification Delivery Log (Module 12) -----------------------------

export type NotificationDeliveryChannel = "sms" | "email" | "in-app";
export type NotificationDeliveryStatus = "queued" | "sent" | "delivered" | "failed";

/**
 * F12-006 — one dispatch attempt logged by Module 12's mockApi plumbing
 * (F12-001–F12-005) on behalf of a source module's own flow (e.g. Module
 * 07's booking confirmation, Module 08's payment receipt, Module 10's
 * auto-cancellation notice). Dispatch logic itself is never rendered —
 * DeliveryLog (F12-006) only reads/retries this log.
 */
export interface NotificationDeliveryEvent {
  id: string;
  /** Owning module's label, e.g. "07 — Application & First-Come Booking". */
  sourceModule: string;
  channel: NotificationDeliveryChannel;
  recipientRef: string;
  templateRef: string;
  status: NotificationDeliveryStatus;
  /** F12-002/F12-003 Outputs: "provider reference" — SMS/email only, set once the provider accepts the attempt; absent for "in-app" and for a still-"queued" attempt. */
  providerRef?: string;
  /** Required when status is "failed" (F12-006 Outputs: "exception list"). */
  exceptionReason?: string;
  timestamp: string;
}

/**
 * F12-005 — one configured routing rule: which template/channels/recipient
 * a source module's lifecycle event dispatches through. "One configured
 * dispatch policy per business event at go-live" (Security) — this is a
 * fixed config set (registration, application, booking, payment, letters,
 * cancellation, refund, auto-cancellation, NOC per the spec's Description),
 * not a user-authored rule builder; `status` is the one thing an operator
 * can change, to suspend a policy without deleting its configuration.
 */
export interface EventAlertMapping {
  id: string;
  eventType: string;
  eventLabel: string;
  /** Owning module's label, e.g. "07 — Application & First-Come Booking". */
  sourceModule: string;
  templateRef: string;
  channels: NotificationDeliveryChannel[];
  /** Human-readable recipient-resolution rule, e.g. "Citizen — booking owner" or "Role — Housing/Estate Officer". */
  recipientRule: string;
  status: "active" | "inactive";
}

/**
 * F02-003 — a named, configurable housing-policy value ("parameters for
 * 90-day balance period, 130-day auto-cancel and 10% refund deduction" —
 * Functional Capabilities). `refund-deduction-percent` and
 * `balance-due-period-days` are read live by their owning flows (F10-002's
 * refund case creation, F07-004's booking creation); `auto-cancel-days` is
 * seeded/editable but has no consumer yet. `min`/`max` back F02-003's
 * "numeric/range checks for policy values" validation on the Config screen.
 */
export interface SystemParameter {
  /** Stable parameter key, e.g. "refund-deduction-percent" — doubles as the row id. */
  id: string;
  label: string;
  value: number;
  unit?: string;
  min?: number;
  max?: number;
  status: "active" | "inactive";
  updatedBy: string;
  updatedAt: string;
}

/**
 * F14-008 — one PDF/Excel export request against an authorized dashboard or
 * packaged report. `sourceView`/`format`/`filtersApplied` match
 * modules/14/mock-data.md's ExportRecord; `status`/`failureReason` are added
 * here so the async generation workflow (Workflow: "request → generate →
 * retrieve/download → audit") has a real pending/processing state to render,
 * same pattern as `PaymentAttempt`.
 */
export interface ExportRecord {
  id: string;
  requestedBy: string;
  requestedByLabel: string;
  sourceView: string;
  sourceLabel: string;
  format: "pdf" | "excel";
  filtersApplied: Record<string, unknown>;
  status: "pending" | "processing" | "completed" | "failed";
  requestedAt: string;
  /** Set the moment `status` becomes "completed" — absent while pending/processing/failed. */
  generatedAt?: string;
  /** Set only on "failed" (F14-008 Risk: large result sets/unsupported formatting). */
  failureReason?: string;
  /** F14-008 "export audit" — every authorized retrieval, appended-only. */
  downloadHistory: ExportDownloadEvent[];
}

/** F14-008 — one authorized retrieval of a completed export. */
export interface ExportDownloadEvent {
  id: string;
  downloadedAt: string;
  downloadedBy: string;
}
