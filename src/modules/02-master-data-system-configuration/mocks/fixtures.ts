/** Fixtures — F02-003 system parameters. docs/04-MOCK-DATA-STRATEGY.md §2.
 * `refund-deduction-percent` (F10-002) and `balance-due-period-days`
 * (F07-004) are read live by their owning flows; `auto-cancel-days` is
 * seeded/editable but has no consumer yet (spec names a 130-day threshold,
 * no auto-cancellation logic reads it so far).
 */
import type { ApprovalWorkflowDefinition, MasterValue, NotificationEvent, NotificationTemplate, SystemParameter } from "@/domain/types";

export const SEED_SYSTEM_PARAMETERS: SystemParameter[] = [
  {
    id: "refund-deduction-percent",
    label: "Refund Deduction %",
    value: 0.1,
    unit: "percent",
    min: 0,
    max: 1,
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: new Date(Date.now() - 200 * 86_400_000).toISOString(),
  },
  {
    id: "balance-due-period-days",
    label: "Balance Due Period",
    value: 90,
    unit: "days",
    min: 1,
    max: 365,
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: new Date(Date.now() - 200 * 86_400_000).toISOString(),
  },
  {
    id: "auto-cancel-days",
    label: "Auto-Cancel Threshold",
    value: 130,
    unit: "days",
    min: 1,
    max: 365,
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: new Date(Date.now() - 200 * 86_400_000).toISOString(),
  },
];

/**
 * F02-001/F02-002 master registers — docs/07-BUILD-SEQUENCE.md Phase 3.
 * Codes are deliberately chosen to line up with Module 03/04's fixtures
 * (`PROJECTS`, `UNITS`) so `masterValuesGateway.checkDependency()` has real
 * matches to find: some values below are genuinely in use (their
 * deactivate action should warn), others are unused seed-only values (free
 * to deactivate) — see gateway.ts's dependency check per masterType.
 */
export const SEED_MASTER_VALUES: MasterValue[] = [
  // layout — housing layout/scheme name, matched against Project.name
  { id: "MST-LAY-001", masterType: "layout", code: "KAVERI-NAGAR", value: "Kaveri Nagar", status: "active" },
  { id: "MST-LAY-002", masterType: "layout", code: "ARKAVATHY", value: "Arkavathy", status: "active" },
  { id: "MST-LAY-003", masterType: "layout", code: "YELAHANKA", value: "Yelahanka", status: "active" },
  { id: "MST-LAY-004", masterType: "layout", code: "DEVANAHALLI", value: "Devanahalli Layout", status: "active" },

  // property-type — matched against Project.type
  { id: "MST-PTY-001", masterType: "property-type", code: "FLATS", value: "Flats", status: "active" },
  { id: "MST-PTY-002", masterType: "property-type", code: "VILLAS", value: "Villas", status: "active" },
  { id: "MST-PTY-003", masterType: "property-type", code: "PLOTS", value: "Plots", status: "active" },

  // bhk — matched against Unit.propertyType / Project.layout text
  { id: "MST-BHK-001", masterType: "bhk", code: "1BHK", value: "1 BHK", status: "active" },
  { id: "MST-BHK-002", masterType: "bhk", code: "2BHK", value: "2 BHK", status: "active" },
  { id: "MST-BHK-003", masterType: "bhk", code: "3BHK", value: "3 BHK", status: "active" },
  { id: "MST-BHK-004", masterType: "bhk", code: "4BHK", value: "4 BHK", status: "active" },

  // facing — matched against Unit.facing
  { id: "MST-FAC-001", masterType: "facing", code: "NORTH", value: "North", status: "active" },
  { id: "MST-FAC-002", masterType: "facing", code: "SOUTH", value: "South", status: "active" },
  { id: "MST-FAC-003", masterType: "facing", code: "EAST", value: "East", status: "active" },
  { id: "MST-FAC-004", masterType: "facing", code: "WEST", value: "West", status: "active" },
  { id: "MST-FAC-005", masterType: "facing", code: "NORTH-EAST", value: "North-East", status: "inactive" },

  // amenity — matched against Project.amenities / Unit.amenities
  { id: "MST-AMN-001", masterType: "amenity", code: "CLUBHOUSE", value: "Clubhouse", status: "active" },
  { id: "MST-AMN-002", masterType: "amenity", code: "MODULAR-KITCHEN", value: "Modular kitchen", status: "active" },
  { id: "MST-AMN-003", masterType: "amenity", code: "PARK", value: "Park", status: "active" },
  { id: "MST-AMN-004", masterType: "amenity", code: "GYM", value: "Gym", status: "active" },
  { id: "MST-AMN-005", masterType: "amenity", code: "SERVANT-ROOM", value: "Servant room", status: "active" },

  // charge-head — one row per Unit.pricing key (see CHARGE_HEAD_PRICING_KEY), applicability/amountBasis F02-002
  { id: "MST-CHG-000", masterType: "charge-head", code: "base-price", value: "Base Price", status: "active", applicability: "per-unit", amountBasis: "fixed-amount" },
  { id: "MST-CHG-001", masterType: "charge-head", code: "booking-amount", value: "Booking Amount", status: "active", applicability: "per-unit", amountBasis: "fixed-amount" },
  { id: "MST-CHG-002", masterType: "charge-head", code: "gst", value: "GST", status: "active", applicability: "per-unit", amountBasis: "percentage-of-base-price" },
  { id: "MST-CHG-003", masterType: "charge-head", code: "registration-charges", value: "Registration Charges", status: "active", applicability: "per-unit", amountBasis: "percentage-of-base-price" },
  { id: "MST-CHG-004", masterType: "charge-head", code: "maintenance-charges", value: "Maintenance Charges", status: "active", applicability: "per-unit", amountBasis: "fixed-amount" },
  { id: "MST-CHG-005", masterType: "charge-head", code: "other-charges", value: "Other Charges", status: "active", applicability: "per-unit", amountBasis: "fixed-amount" },
  { id: "MST-CHG-006", masterType: "charge-head", code: "legacy-processing-fee", value: "Legacy Processing Fee", status: "inactive", applicability: "per-unit", amountBasis: "fixed-amount" },

  // document-type — matched against ProjectDocument/UnitDocument documentType, required F02-002
  { id: "MST-DOC-001", masterType: "document-type", code: "photograph", value: "Photograph", status: "active", required: true },
  { id: "MST-DOC-002", masterType: "document-type", code: "brochure", value: "Brochure", status: "active", required: false },
  { id: "MST-DOC-003", masterType: "document-type", code: "layout-plan", value: "Layout Plan", status: "active", required: true },
  { id: "MST-DOC-004", masterType: "document-type", code: "floor-plan", value: "Floor Plan", status: "active", required: true },
  { id: "MST-DOC-005", masterType: "document-type", code: "drawing", value: "Drawing", status: "active", required: false },
  { id: "MST-DOC-006", masterType: "document-type", code: "supporting-document", value: "Supporting Document", status: "active", required: false },
];

export const NOTIFICATION_EVENTS: NotificationEvent[] = [
  "booking-confirmed",
  "payment-received",
  "balance-due-reminder",
  "booking-cancelled",
  "registration-scheduled",
];

/** F02-003 "mandatory placeholders" validation — the allow-listed {{token}} set per event; NotificationTemplateEditor's Validate action flags any token outside this list. */
export const EVENT_TOKENS: Record<NotificationEvent, string[]> = {
  "booking-confirmed": ["bookingId", "unitNo", "dueDate"],
  "payment-received": ["bookingId", "amount", "paymentDate"],
  "balance-due-reminder": ["bookingId", "unitNo", "dueDate", "balanceAmount"],
  "booking-cancelled": ["bookingId", "unitNo", "cancelReason"],
  "registration-scheduled": ["bookingId", "unitNo", "appointmentDate"],
};

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

/**
 * F02-003 notification templates — one lineage per channel+event pair
 * seeded, some with a superseded prior version to demonstrate history
 * (booking-confirmed/sms), some left as an untouched draft
 * (booking-confirmed/email, registration-scheduled/sms) to exercise the
 * validate → activate workflow from the UI.
 */
export const SEED_NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  {
    id: "NTP-0001",
    lineageId: "NTP-0001",
    version: 1,
    channel: "sms",
    event: "booking-confirmed",
    body: "Booking {{bookingId}} confirmed.",
    status: "inactive",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(120),
  },
  {
    id: "NTP-0002",
    lineageId: "NTP-0001",
    version: 2,
    channel: "sms",
    event: "booking-confirmed",
    body: "Your booking {{bookingId}} for unit {{unitNo}} is confirmed. Balance due by {{dueDate}}.",
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(60),
  },
  {
    id: "NTP-0003",
    lineageId: "NTP-0003",
    version: 1,
    channel: "email",
    event: "booking-confirmed",
    subject: "Booking Confirmed — {{bookingId}}",
    body: "Dear applicant, your booking {{bookingId}} for unit {{unitNo}} is confirmed. Balance due by {{dueDate}}.",
    status: "draft",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(10),
  },
  {
    id: "NTP-0004",
    lineageId: "NTP-0004",
    version: 1,
    channel: "sms",
    event: "payment-received",
    body: "Payment of {{amount}} received for booking {{bookingId}} on {{paymentDate}}.",
    status: "active",
    updatedBy: "Accounts Officer",
    updatedAt: daysAgo(90),
  },
  {
    id: "NTP-0005",
    lineageId: "NTP-0005",
    version: 1,
    channel: "email",
    event: "balance-due-reminder",
    subject: "Balance Due Reminder — {{bookingId}}",
    body: "Your balance of {{balanceAmount}} for unit {{unitNo}} is due by {{dueDate}}.",
    status: "active",
    updatedBy: "Accounts Officer",
    updatedAt: daysAgo(45),
  },
  {
    id: "NTP-0006",
    lineageId: "NTP-0006",
    version: 1,
    channel: "portal",
    event: "booking-cancelled",
    subject: "Booking Cancelled",
    body: "Booking {{bookingId}} for unit {{unitNo}} was cancelled. Reason: {{cancelReason}}.",
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(30),
  },
  {
    id: "NTP-0007",
    lineageId: "NTP-0007",
    version: 1,
    channel: "sms",
    event: "registration-scheduled",
    body: "Registration for {{unitNo}} scheduled on {{appointmentDate}}. Booking {{bookingId}}.",
    status: "draft",
    updatedBy: "Registration Officer",
    updatedAt: daysAgo(5),
  },
];

/**
 * F02-004 approval workflow definitions — Post ids match the seeded
 * approval-eligible Posts in Module 01's fixtures (POST-0002 Engineering
 * Officer, POST-0003 Housing/Estate Officer, POST-0004 Accounts Officer).
 * `project-publish` is active (ProjectApprovalWorklist's live consumer);
 * `cancellation` is left as a draft to exercise the builder's Activate step.
 */
export const SEED_APPROVAL_WORKFLOWS: ApprovalWorkflowDefinition[] = [
  {
    id: "AWF-0001",
    processType: "project-publish",
    levels: [
      { level: 1, postIds: ["POST-0002"] },
      { level: 2, postIds: ["POST-0003"] },
    ],
    actions: ["Approve", "Reject", "Send Back", "Hold", "Reassign", "Delegate"],
    status: "active",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(150),
  },
  {
    id: "AWF-0002",
    processType: "cancellation",
    levels: [{ level: 1, postIds: ["POST-0004"] }],
    actions: ["Approve", "Reject", "Hold"],
    status: "draft",
    updatedBy: "Super Administrator",
    updatedAt: daysAgo(3),
  },
];
