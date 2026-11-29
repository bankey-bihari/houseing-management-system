/** Fixtures — F11-001 NOC request capture, F11-002 scrutiny & approval, F11-003 issuance, F11-004 reissue/withdraw. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { NocDocument, NocIssuance, NocRequest, NocScrutinyChecklistItem } from "@/domain/types";

/** Seeded onto every new NOC request's document checklist — spec's "loan-request support and other BDA-configured NOC documents". */
export const REQUIRED_NOC_DOCUMENT_TYPES: Omit<NocDocument, "status" | "fileName">[] = [
  { type: "loan-sanction-letter", label: "Bank Loan Sanction Letter", required: true },
  { type: "noc-request-letter", label: "Bank's Loan/NOC Request Letter", required: true },
  { type: "booking-proof", label: "Booking/Allotment Confirmation Copy", required: true },
  { type: "identity-proof", label: "Applicant Identity Proof", required: false },
];

/** F11-002's "Required scrutiny findings" — seeded unchecked onto every new NOC request; NOC Desk verifies each before routing for approval. */
export const NOC_SCRUTINY_CHECKLIST_TEMPLATE: Omit<NocScrutinyChecklistItem, "checked">[] = [
  { key: "linkage", label: "Booking/allotment linkage verified against the citizen's own record" },
  { key: "bank-loan", label: "Bank name and loan reference particulars verified" },
  { key: "documents", label: "Required supporting documents verified" },
  { key: "duplicate", label: "No duplicate active NOC case exists for this bank and property" },
];

/**
 * F11-003 "template-based NOC preparation" — the BDA-configured letter
 * template's merge body. Module 02 (real template configuration) isn't built
 * yet, so this is a single static template rather than a configurable one;
 * `{{placeholders}}` are merged by the issuance screen at review/issue time.
 */
export const NOC_LETTER_TEMPLATE_VERSION = "v1";
export const NOC_LETTER_TEMPLATE = `This is to certify that the Bangalore Development Authority (BDA) has NO OBJECTION to {{bankName}} sanctioning and disbursing a housing loan against the property described below, in favour of {{applicantName}}.

Property: {{propertyLabel}}
Booking / Allotment Reference: {{bookingId}}
Loan Reference: {{loanRef}}

This No Objection Certificate is issued solely for the purpose of the above-named bank's loan sanction and disbursal process and does not confer any additional right, title, or interest beyond the applicant's existing booking/allotment.`;

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

const DEMO_CITIZEN_ID = "CIT-3001";

function makeNocIssuance(overrides: Partial<NocIssuance> & Pick<NocIssuance, "id" | "nocNumber" | "version">): NocIssuance {
  return {
    issuedAt: daysAgo(2),
    issuedBy: "Housing/Estate Officer",
    templateVersion: NOC_LETTER_TEMPLATE_VERSION,
    downloads: [],
    ...overrides,
  };
}

/**
 * Two seeded cases against module 07's confirmed demo bookings (SEED_BOOKINGS)
 * so both F11-001 (duplicate-request rule, acknowledgement) and F11-002
 * (scrutiny checklist, approver decision, delegate/reassign, decision
 * timeline) have something to demonstrate on first load:
 *  - NOC-DEMO001 (BKG-DEMO003) — Scrutiny Pending, checklist untouched, for
 *    the NOC Desk's scrutiny stage.
 *  - NOC-DEMO002 (BKG-DEMO002) — Under Approval at Level 1, checklist fully
 *    verified, for the Approver's decision stage.
 */
export const SEED_NOC_REQUESTS: NocRequest[] = [
  {
    id: "NOC-DEMO001",
    bookingId: "BKG-DEMO003",
    citizenId: DEMO_CITIZEN_ID,
    channel: "online",
    status: "scrutiny-pending",
    bankName: "State Bank of India",
    loanRef: "SBI-HL-2026-99213",
    documents: REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: false })),
    history: [
      { id: "NOCH-DEMO001-1", action: "Draft created", actor: "Citizen", at: daysAgo(4) },
      { id: "NOCH-DEMO001-2", action: "Submitted and routed for scrutiny", actor: "Citizen", at: daysAgo(3) },
    ],
    createdAt: daysAgo(4),
    updatedAt: daysAgo(3),
  },
  {
    id: "NOC-DEMO002",
    bookingId: "BKG-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    channel: "online",
    status: "under-approval",
    bankName: "HDFC Bank",
    loanRef: "HDFC-HL-2026-4471",
    documents: REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: true })),
    assignedApproverLevel: 1,
    history: [
      { id: "NOCH-DEMO002-1", action: "Draft created", actor: "Citizen", at: daysAgo(9) },
      { id: "NOCH-DEMO002-2", action: "Submitted and routed for scrutiny", actor: "Citizen", at: daysAgo(8) },
      {
        id: "NOCH-DEMO002-3",
        action: "Scrutiny completed — routed for approval",
        actor: "Housing/Estate Officer",
        at: daysAgo(6),
        remarks: "All checklist items verified; documents in order.",
      },
    ],
    createdAt: daysAgo(9),
    updatedAt: daysAgo(6),
  },
  /** NOC-DEMO003 (BKG-DEMO003) — Approved, nothing issued yet: F11-003's entry state for "Template Prep & Review". */
  {
    id: "NOC-DEMO003",
    bookingId: "BKG-DEMO003",
    citizenId: DEMO_CITIZEN_ID,
    channel: "online",
    status: "approved",
    bankName: "Axis Bank",
    loanRef: "AXIS-HL-2026-77120",
    documents: REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: true })),
    assignedApproverLevel: 1,
    history: [
      { id: "NOCH-DEMO003-1", action: "Draft created", actor: "Citizen", at: daysAgo(12) },
      { id: "NOCH-DEMO003-2", action: "Submitted and routed for scrutiny", actor: "Citizen", at: daysAgo(11) },
      {
        id: "NOCH-DEMO003-3",
        action: "Scrutiny completed — routed for approval",
        actor: "Housing/Estate Officer",
        at: daysAgo(9),
        remarks: "All checklist items verified; documents in order.",
      },
      { id: "NOCH-DEMO003-4", action: "Approved", actor: "Deputy Commissioner (Housing)", at: daysAgo(7) },
    ],
    createdAt: daysAgo(12),
    updatedAt: daysAgo(7),
  },
  /** NOC-DEMO004 (BKG-DEMO002) — Issued with one numbered copy already downloaded once: F11-003's "Issued Copy"/download-history state. */
  {
    id: "NOC-DEMO004",
    bookingId: "BKG-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    channel: "online",
    status: "issued",
    bankName: "ICICI Bank",
    loanRef: "ICICI-HL-2026-30845",
    documents: REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: true })),
    assignedApproverLevel: 1,
    issuances: [
      makeNocIssuance({
        id: "NOCISS-DEMO004-1",
        nocNumber: "NOC-LTR-2026-00041",
        version: 1,
        issuedAt: daysAgo(5),
        downloads: [{ id: "NOCDL-DEMO004-1", downloadedAt: daysAgo(4), downloadedBy: "Citizen" }],
      }),
    ],
    history: [
      { id: "NOCH-DEMO004-1", action: "Draft created", actor: "Citizen", at: daysAgo(20) },
      { id: "NOCH-DEMO004-2", action: "Submitted and routed for scrutiny", actor: "Citizen", at: daysAgo(19) },
      { id: "NOCH-DEMO004-3", action: "Scrutiny completed — routed for approval", actor: "Housing/Estate Officer", at: daysAgo(17) },
      { id: "NOCH-DEMO004-4", action: "Approved", actor: "Deputy Commissioner (Housing)", at: daysAgo(15) },
      { id: "NOCH-DEMO004-5", action: "NOC issued — NOC-LTR-2026-00041", actor: "Housing/Estate Officer", at: daysAgo(5) },
    ],
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  },
  /** NOC-DEMO005 (BKG-DEMO003) — Reissued: original copy superseded, current version 2 for F11-004's supersession display. */
  {
    id: "NOC-DEMO005",
    bookingId: "BKG-DEMO003",
    citizenId: DEMO_CITIZEN_ID,
    channel: "officer-assisted",
    status: "reissued",
    bankName: "Bank of Baroda",
    loanRef: "BOB-HL-2025-11938",
    enteredBy: "Housing/Estate Officer",
    documents: REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: true })),
    assignedApproverLevel: 1,
    issuances: [
      makeNocIssuance({
        id: "NOCISS-DEMO005-1",
        nocNumber: "NOC-LTR-2025-00019",
        version: 1,
        issuedAt: daysAgo(60),
        downloads: [{ id: "NOCDL-DEMO005-1", downloadedAt: daysAgo(55), downloadedBy: "Citizen" }],
      }),
      makeNocIssuance({
        id: "NOCISS-DEMO005-2",
        nocNumber: "NOC-LTR-2026-00002",
        version: 2,
        issuedAt: daysAgo(30),
        downloads: [{ id: "NOCDL-DEMO005-2", downloadedAt: daysAgo(28), downloadedBy: "Citizen" }],
      }),
    ],
    history: [
      { id: "NOCH-DEMO005-1", action: "Draft created", actor: "Housing/Estate Officer", at: daysAgo(70) },
      { id: "NOCH-DEMO005-2", action: "Submitted and routed for scrutiny", actor: "Housing/Estate Officer", at: daysAgo(69) },
      { id: "NOCH-DEMO005-3", action: "Scrutiny completed — routed for approval", actor: "Housing/Estate Officer", at: daysAgo(67) },
      { id: "NOCH-DEMO005-4", action: "Approved", actor: "Deputy Commissioner (Housing)", at: daysAgo(65) },
      { id: "NOCH-DEMO005-5", action: "NOC issued — NOC-LTR-2025-00019", actor: "Housing/Estate Officer", at: daysAgo(60) },
      {
        id: "NOCH-DEMO005-6",
        action: "Reissued — NOC-LTR-2026-00002 (supersedes NOC-LTR-2025-00019)",
        actor: "Housing/Estate Officer",
        at: daysAgo(30),
        remarks: "Bank requested updated loan reference format on the letter.",
      },
    ],
    createdAt: daysAgo(70),
    updatedAt: daysAgo(30),
  },
];
