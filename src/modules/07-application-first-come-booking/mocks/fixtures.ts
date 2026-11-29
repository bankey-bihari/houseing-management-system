/** Fixtures — F07-001 document checklist. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type {
  Application,
  ApplicationDocument,
  Booking,
  BookingConfirmationDocument,
  BookingContentionEvent,
  PaymentAttempt,
  PaymentDue,
} from "@/domain/types";

/** Seeded onto every new draft application's document checklist. */
export const REQUIRED_DOCUMENT_TYPES: Omit<ApplicationDocument, "status" | "fileName">[] = [
  { type: "identity-proof", label: "Identity Proof (Aadhaar / Voter ID)", required: true },
  { type: "address-proof", label: "Address Proof", required: true },
  { type: "photograph", label: "Passport-size Photograph", required: true },
  { type: "pan-card", label: "PAN Card", required: true },
  { type: "income-proof", label: "Income Proof", required: false },
];

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

/**
 * Demo-only seed rows for the default citizen identity (CIT-3001, see
 * IdentityProvider.ts) so the "My Bookings" screen has something to show on
 * first load — every other module pre-seeds its fixtures rather than relying
 * on the citizen having run the wizard first in this session.
 */
const DEMO_CITIZEN_ID = "CIT-3001";

export const SEED_APPLICATIONS: Application[] = [
  {
    id: "APP-DEMO001",
    citizenId: DEMO_CITIZEN_ID,
    unitId: "UNIT-A201",
    channel: "online",
    status: "draft",
    financingMode: "regular",
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "pending" })),
    declarations: { informationTrue: false, noOtherActiveApplication: false, termsAccepted: false },
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    id: "APP-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Ramesh Gowda",
      mobile: "9800000000",
      address: { line1: "12, MG Road", city: "Bengaluru", state: "Karnataka", pincode: "560001" },
    },
    nominee: { name: "Priya Gowda", relation: "Spouse" },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(25),
    updatedAt: daysAgo(20),
  },
  {
    id: "APP-DEMO003",
    citizenId: DEMO_CITIZEN_ID,
    unitId: "UNIT-A301",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Ramesh Gowda",
      mobile: "9800000000",
      address: { line1: "12, MG Road", city: "Bengaluru", state: "Karnataka", pincode: "560001" },
    },
    nominee: { name: "Priya Gowda", relation: "Spouse" },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(70),
    updatedAt: daysAgo(65),
  },
  {
    id: "APP-DEMO004",
    citizenId: DEMO_CITIZEN_ID,
    unitId: "UNIT-2001",
    channel: "online",
    status: "rejected",
    financingMode: "regular",
    applicant: {
      fullName: "Ramesh Gowda",
      mobile: "9800000000",
      address: { line1: "12, MG Road", city: "Bengaluru", state: "Karnataka", pincode: "560001" },
    },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(40),
    updatedAt: daysAgo(38),
  },
  // Losing/exception attempts behind SEED_CONTENTION_EVENTS below — second
  // citizens who applied for a unit that another applicant booked first.
  {
    id: "APP-DEMO005",
    citizenId: "CIT-3002",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Sunita Rao",
      mobile: "9811111111",
      address: { line1: "44, Residency Road", city: "Bengaluru", state: "Karnataka", pincode: "560025" },
    },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
  {
    id: "APP-DEMO006",
    citizenId: "CIT-3003",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Manoj Iyer",
      mobile: "9822222222",
      address: { line1: "7, Church Street", city: "Bengaluru", state: "Karnataka", pincode: "560001" },
    },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(5),
    updatedAt: daysAgo(5),
  },
  {
    id: "APP-DEMO007",
    citizenId: "CIT-3002",
    unitId: "UNIT-2003",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Sunita Rao",
      mobile: "9811111111",
      address: { line1: "44, Residency Road", city: "Bengaluru", state: "Karnataka", pincode: "560025" },
    },
    documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(30),
    updatedAt: daysAgo(28),
  },
];

export const SEED_BOOKINGS: Booking[] = [
  {
    id: "BKG-DEMO002",
    applicationId: "APP-DEMO002",
    unitId: "UNIT-2002",
    citizenId: DEMO_CITIZEN_ID,
    bookingDate: daysAgo(20),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-DEMO003",
    applicationId: "APP-DEMO003",
    unitId: "UNIT-A301",
    citizenId: DEMO_CITIZEN_ID,
    bookingDate: daysAgo(65),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
];

export const SEED_PAYMENT_DUES: PaymentDue[] = [
  {
    id: "DUE-DEMO002",
    bookingId: "BKG-DEMO002",
    head: "booking-amount",
    totalPayable: 360_000,
    paidAmount: 180_000,
    dueDate: new Date(new Date(daysAgo(20)).getTime() + 90 * 86_400_000).toISOString(),
    status: "partial",
  },
  {
    id: "DUE-DEMO003",
    bookingId: "BKG-DEMO003",
    head: "booking-amount",
    totalPayable: 290_000,
    paidAmount: 290_000,
    dueDate: new Date(new Date(daysAgo(65)).getTime() + 90 * 86_400_000).toISOString(),
    status: "settled",
  },
];

export const SEED_PAYMENT_ATTEMPTS: PaymentAttempt[] = [
  {
    id: "PAY-DEMO002",
    bookingId: "BKG-DEMO002",
    dueId: "DUE-DEMO002",
    amount: 180_000,
    method: "half",
    gatewayRef: "GW-REF-DEMO0002",
    status: "success",
    initiatedAt: daysAgo(20),
    settledAt: daysAgo(20),
  },
  {
    id: "PAY-DEMO003",
    bookingId: "BKG-DEMO003",
    dueId: "DUE-DEMO003",
    amount: 290_000,
    method: "full",
    gatewayRef: "GW-REF-DEMO0003",
    status: "success",
    initiatedAt: daysAgo(65),
    settledAt: daysAgo(65),
  },
];

/** F07-005 — one winning attempt, one losing "unavailable" attempt (same unit,
 * near-simultaneous), one unresolved duplicate-payment exception, and one
 * already-resolved exception for register variety. */
export const SEED_CONTENTION_EVENTS: BookingContentionEvent[] = [
  {
    id: "CNT-DEMO001",
    unitId: "UNIT-2002",
    applicationId: "APP-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    bookingId: "BKG-DEMO002",
    paymentRef: "GW-REF-DEMO0002",
    attemptedAt: daysAgo(20),
    outcome: "booked",
  },
  {
    id: "CNT-DEMO002",
    unitId: "UNIT-2002",
    applicationId: "APP-DEMO005",
    citizenId: "CIT-3002",
    paymentRef: "GW-REF-DEMO0005",
    attemptedAt: daysAgo(20),
    outcome: "unavailable",
  },
  {
    id: "CNT-DEMO003",
    unitId: "UNIT-2001",
    applicationId: "APP-DEMO006",
    citizenId: "CIT-3003",
    paymentRef: "GW-REF-DEMO0006",
    attemptedAt: daysAgo(5),
    outcome: "duplicate-payment-exception",
    resolution: { status: "unresolved" },
  },
  {
    id: "CNT-DEMO004",
    unitId: "UNIT-2003",
    applicationId: "APP-DEMO007",
    citizenId: "CIT-3002",
    paymentRef: "GW-REF-DEMO0007",
    attemptedAt: daysAgo(30),
    outcome: "duplicate-payment-exception",
    resolution: {
      status: "resolved",
      notes: "Payment refunded to citizen; unit re-released to available inventory.",
      resolvedBy: "Housing/Estate Officer",
      resolvedAt: daysAgo(28),
    },
  },
];

/** F07-006 — one confirmation artefact per confirmed SEED_BOOKING: BKG-DEMO003
 * already released (original issue on record), BKG-DEMO002 still awaiting
 * release, so the officer screen demonstrates both states. */
export const SEED_BOOKING_CONFIRMATIONS: BookingConfirmationDocument[] = [
  {
    id: "DOC-DEMO002",
    bookingId: "BKG-DEMO002",
    status: "not-released",
    history: [],
  },
  {
    id: "DOC-DEMO003",
    bookingId: "BKG-DEMO003",
    status: "released",
    history: [
      {
        id: "ISS-DEMO003-1",
        type: "original",
        issuedAt: daysAgo(64),
        issuedBy: "Housing/Estate Officer",
      },
    ],
  },
];
