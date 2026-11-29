/** Fixtures — F09-001/F09-002/F09-003/F09-004 demo data. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type {
  AllotmentLetter,
  Application,
  Booking,
  PaymentDue,
  PossessionRecord,
  RegistrationRecord,
  SaleDeed,
} from "@/domain/types";

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

/**
 * Own dedicated bookings/applications (not Module 07's demo rows) so this
 * module's worklist has enough fully-paid variety to demonstrate the
 * eligibility filter: three pending letter generation, one already lettered
 * (excluded), one still part-paid (excluded).
 */
export const SEED_ALLOTMENT_APPLICATIONS: Application[] = [
  {
    id: "APP-ALT001",
    citizenId: "CIT-4001",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Lakshmi Narayan",
      mobile: "9833000001",
      address: { line1: "18, Jayanagar 4th Block", city: "Bengaluru", state: "Karnataka", pincode: "560011" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(110),
    updatedAt: daysAgo(100),
  },
  {
    id: "APP-ALT002",
    citizenId: "CIT-4002",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "home-loan",
    applicant: {
      fullName: "Arvind Kumar",
      mobile: "9833000002",
      address: { line1: "27, Indiranagar 2nd Stage", city: "Bengaluru", state: "Karnataka", pincode: "560038" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(95),
    updatedAt: daysAgo(85),
  },
  {
    id: "APP-ALT003",
    citizenId: "CIT-4003",
    unitId: "UNIT-2003",
    channel: "officer-assisted",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Deepa Shetty",
      mobile: "9833000003",
      address: { line1: "5, Malleshwaram 8th Cross", city: "Bengaluru", state: "Karnataka", pincode: "560003" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(80),
    updatedAt: daysAgo(70),
  },
  {
    id: "APP-ALT004",
    citizenId: "CIT-4004",
    unitId: "UNIT-2004",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Ravi Prakash",
      mobile: "9833000004",
      address: { line1: "62, Basavanagudi", city: "Bengaluru", state: "Karnataka", pincode: "560004" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(130),
    updatedAt: daysAgo(120),
  },
  {
    id: "APP-ALT005",
    citizenId: "CIT-4005",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Kavita Nair",
      mobile: "9833000005",
      address: { line1: "9, Koramangala 5th Block", city: "Bengaluru", state: "Karnataka", pincode: "560095" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(40),
    updatedAt: daysAgo(35),
  },
];

export const SEED_ALLOTMENT_BOOKINGS: Booking[] = [
  {
    id: "BKG-ALT001",
    applicationId: "APP-ALT001",
    unitId: "UNIT-2001",
    citizenId: "CIT-4001",
    bookingDate: daysAgo(100),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-ALT002",
    applicationId: "APP-ALT002",
    unitId: "UNIT-2002",
    citizenId: "CIT-4002",
    bookingDate: daysAgo(85),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-ALT003",
    applicationId: "APP-ALT003",
    unitId: "UNIT-2003",
    citizenId: "CIT-4003",
    bookingDate: daysAgo(70),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Already lettered — excluded from the worklist by allotmentGateway.listEligible.
  {
    id: "BKG-ALT004",
    applicationId: "APP-ALT004",
    unitId: "UNIT-2004",
    citizenId: "CIT-4004",
    bookingDate: daysAgo(120),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Still part-paid — excluded, not yet fully paid.
  {
    id: "BKG-ALT005",
    applicationId: "APP-ALT005",
    unitId: "UNIT-2001",
    citizenId: "CIT-4005",
    bookingDate: daysAgo(35),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
];

export const SEED_ALLOTMENT_PAYMENT_DUES: PaymentDue[] = [
  {
    id: "DUE-ALT001",
    bookingId: "BKG-ALT001",
    head: "booking-amount",
    totalPayable: 4_200_000,
    paidAmount: 4_200_000,
    dueDate: daysAgo(10),
    status: "settled",
  },
  {
    id: "DUE-ALT002",
    bookingId: "BKG-ALT002",
    head: "booking-amount",
    totalPayable: 3_850_000,
    paidAmount: 3_850_000,
    dueDate: daysAgo(5),
    status: "settled",
  },
  {
    id: "DUE-ALT003",
    bookingId: "BKG-ALT003",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(2),
    status: "settled",
  },
  {
    id: "DUE-ALT004",
    bookingId: "BKG-ALT004",
    head: "booking-amount",
    totalPayable: 4_500_000,
    paidAmount: 4_500_000,
    dueDate: daysAgo(30),
    status: "settled",
  },
  {
    id: "DUE-ALT005",
    bookingId: "BKG-ALT005",
    head: "booking-amount",
    totalPayable: 4_200_000,
    paidAmount: 2_100_000,
    dueDate: daysAgo(-55),
    status: "partial",
  },
];

/** BKG-ALT004's original allotment letter, already issued — demonstrates the worklist excluding a booking once its letter exists. */
export const SEED_ALLOTMENT_LETTERS: AllotmentLetter[] = [
  {
    id: "ALT-0001",
    bookingId: "BKG-ALT004",
    version: 1,
    status: "issued",
    issuedAt: daysAgo(25),
    issuedBy: "Housing/Estate Officer",
  },
];

/**
 * Own dedicated bookings for F09-002's Sale Deed Worklist: three lettered,
 * fully-paid bookings pending draft generation (eligible), one already past
 * draft generation (excluded — has a SaleDeed), and one still awaiting its
 * allotment letter (excluded — hasn't cleared F09-001 yet).
 */
export const SEED_DEED_APPLICATIONS: Application[] = [
  {
    id: "APP-DEED001",
    citizenId: "CIT-5001",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Suresh Babu",
      mobile: "9833100001",
      address: { line1: "14, HSR Layout Sector 2", city: "Bengaluru", state: "Karnataka", pincode: "560102" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(150),
    updatedAt: daysAgo(140),
  },
  {
    id: "APP-DEED002",
    citizenId: "CIT-5002",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "home-loan",
    applicant: {
      fullName: "Meera Iyer",
      mobile: "9833100002",
      address: { line1: "31, Whitefield Main Road", city: "Bengaluru", state: "Karnataka", pincode: "560066" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(145),
    updatedAt: daysAgo(135),
  },
  {
    id: "APP-DEED003",
    citizenId: "CIT-5003",
    unitId: "UNIT-2003",
    channel: "officer-assisted",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Nagesh Rao",
      mobile: "9833100003",
      address: { line1: "8, Rajajinagar 1st Block", city: "Bengaluru", state: "Karnataka", pincode: "560010" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(138),
    updatedAt: daysAgo(128),
  },
  {
    id: "APP-DEED004",
    citizenId: "CIT-5004",
    unitId: "UNIT-2004",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Priya Desai",
      mobile: "9833100004",
      address: { line1: "62, Jayanagar 9th Block", city: "Bengaluru", state: "Karnataka", pincode: "560069" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(160),
    updatedAt: daysAgo(150),
  },
  {
    id: "APP-DEED005",
    citizenId: "CIT-5005",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Vikram Holla",
      mobile: "9833100005",
      address: { line1: "3, Banashankari 3rd Stage", city: "Bengaluru", state: "Karnataka", pincode: "560085" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(60),
    updatedAt: daysAgo(50),
  },
];

export const SEED_DEED_BOOKINGS: Booking[] = [
  {
    id: "BKG-DEED001",
    applicationId: "APP-DEED001",
    unitId: "UNIT-2001",
    citizenId: "CIT-5001",
    bookingDate: daysAgo(140),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-DEED002",
    applicationId: "APP-DEED002",
    unitId: "UNIT-2002",
    citizenId: "CIT-5002",
    bookingDate: daysAgo(135),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-DEED003",
    applicationId: "APP-DEED003",
    unitId: "UNIT-2003",
    citizenId: "CIT-5003",
    bookingDate: daysAgo(128),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Already past draft generation — excluded, a SaleDeed already exists for this booking.
  {
    id: "BKG-DEED004",
    applicationId: "APP-DEED004",
    unitId: "UNIT-2004",
    citizenId: "CIT-5004",
    bookingDate: daysAgo(150),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Fully paid but no allotment letter yet — excluded, hasn't cleared F09-001.
  {
    id: "BKG-DEED005",
    applicationId: "APP-DEED005",
    unitId: "UNIT-2001",
    citizenId: "CIT-5005",
    bookingDate: daysAgo(50),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
];

export const SEED_DEED_PAYMENT_DUES: PaymentDue[] = [
  {
    id: "DUE-DEED001",
    bookingId: "BKG-DEED001",
    head: "booking-amount",
    totalPayable: 3_950_000,
    paidAmount: 3_950_000,
    dueDate: daysAgo(50),
    status: "settled",
  },
  {
    id: "DUE-DEED002",
    bookingId: "BKG-DEED002",
    head: "booking-amount",
    totalPayable: 4_100_000,
    paidAmount: 4_100_000,
    dueDate: daysAgo(45),
    status: "settled",
  },
  {
    id: "DUE-DEED003",
    bookingId: "BKG-DEED003",
    head: "booking-amount",
    totalPayable: 3_700_000,
    paidAmount: 3_700_000,
    dueDate: daysAgo(38),
    status: "settled",
  },
  {
    id: "DUE-DEED004",
    bookingId: "BKG-DEED004",
    head: "booking-amount",
    totalPayable: 4_450_000,
    paidAmount: 4_450_000,
    dueDate: daysAgo(60),
    status: "settled",
  },
  {
    id: "DUE-DEED005",
    bookingId: "BKG-DEED005",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(20),
    status: "settled",
  },
];

/** Allotment letters for the F09-002 demo bookings — all issued, so eligibility for the deed worklist turns on whether a SaleDeed already exists. */
export const SEED_DEED_ALLOTMENT_LETTERS: AllotmentLetter[] = [
  { id: "ALT-DEED001", bookingId: "BKG-DEED001", version: 1, status: "issued", issuedAt: daysAgo(35), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-DEED002", bookingId: "BKG-DEED002", version: 1, status: "issued", issuedAt: daysAgo(30), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-DEED003", bookingId: "BKG-DEED003", version: 1, status: "issued", issuedAt: daysAgo(25), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-DEED004", bookingId: "BKG-DEED004", version: 1, status: "issued", issuedAt: daysAgo(40), issuedBy: "Housing/Estate Officer" },
  // BKG-DEED005 intentionally has no allotment letter yet.
];

/** BKG-DEED004's draft sale deed — already generated, so it's excluded from the "pending generation" worklist. */
export const SEED_SALE_DEEDS: SaleDeed[] = [
  {
    id: "DEED-0001",
    bookingId: "BKG-DEED004",
    allotmentId: "ALT-DEED004",
    version: 1,
    measurements: { carpetAreaSqft: 1180, builtUpAreaSqft: 1350 },
    status: "draft",
    approvalHistory: [],
  },
];

/**
 * Own dedicated bookings for F09-003's Registration Worklist: three approved
 * deeds with no registration record yet (eligible), one deed still under
 * review (excluded — not yet approved for offline registration), and one
 * approved deed that already has a registration record (excluded — no
 * longer pending).
 */
export const SEED_REG_APPLICATIONS: Application[] = [
  {
    id: "APP-REG001",
    citizenId: "CIT-6001",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Anitha Ramesh",
      mobile: "9833200001",
      address: { line1: "22, Vijayanagar 1st Stage", city: "Bengaluru", state: "Karnataka", pincode: "560040" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(200),
    updatedAt: daysAgo(190),
  },
  {
    id: "APP-REG002",
    citizenId: "CIT-6002",
    unitId: "UNIT-2003",
    channel: "online",
    status: "approved",
    financingMode: "home-loan",
    applicant: {
      fullName: "Manjunath Gowda",
      mobile: "9833200002",
      address: { line1: "45, RT Nagar", city: "Bengaluru", state: "Karnataka", pincode: "560032" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(195),
    updatedAt: daysAgo(185),
  },
  {
    id: "APP-REG003",
    citizenId: "CIT-6003",
    unitId: "UNIT-2004",
    channel: "officer-assisted",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Shalini Prasad",
      mobile: "9833200003",
      address: { line1: "11, Yeshwanthpur", city: "Bengaluru", state: "Karnataka", pincode: "560022" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(180),
    updatedAt: daysAgo(170),
  },
  {
    id: "APP-REG004",
    citizenId: "CIT-6004",
    unitId: "UNIT-2001",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Faisal Ahmed",
      mobile: "9833200004",
      address: { line1: "7, Frazer Town", city: "Bengaluru", state: "Karnataka", pincode: "560005" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(210),
    updatedAt: daysAgo(200),
  },
  {
    id: "APP-REG005",
    citizenId: "CIT-6005",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Geetha Kulkarni",
      mobile: "9833200005",
      address: { line1: "60, Malleshpalya", city: "Bengaluru", state: "Karnataka", pincode: "560075" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(170),
    updatedAt: daysAgo(160),
  },
];

export const SEED_REG_BOOKINGS: Booking[] = [
  {
    id: "BKG-REG001",
    applicationId: "APP-REG001",
    unitId: "UNIT-2002",
    citizenId: "CIT-6001",
    bookingDate: daysAgo(190),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-REG002",
    applicationId: "APP-REG002",
    unitId: "UNIT-2003",
    citizenId: "CIT-6002",
    bookingDate: daysAgo(185),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-REG003",
    applicationId: "APP-REG003",
    unitId: "UNIT-2004",
    citizenId: "CIT-6003",
    bookingDate: daysAgo(170),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Deed still under review — excluded, not yet approved for offline registration.
  {
    id: "BKG-REG004",
    applicationId: "APP-REG004",
    unitId: "UNIT-2001",
    citizenId: "CIT-6004",
    bookingDate: daysAgo(200),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Approved deed already has a registration record — excluded, no longer pending.
  {
    id: "BKG-REG005",
    applicationId: "APP-REG005",
    unitId: "UNIT-2002",
    citizenId: "CIT-6005",
    bookingDate: daysAgo(160),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
];

export const SEED_REG_PAYMENT_DUES: PaymentDue[] = [
  {
    id: "DUE-REG001",
    bookingId: "BKG-REG001",
    head: "booking-amount",
    totalPayable: 3_850_000,
    paidAmount: 3_850_000,
    dueDate: daysAgo(100),
    status: "settled",
  },
  {
    id: "DUE-REG002",
    bookingId: "BKG-REG002",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(95),
    status: "settled",
  },
  {
    id: "DUE-REG003",
    bookingId: "BKG-REG003",
    head: "booking-amount",
    totalPayable: 4_500_000,
    paidAmount: 4_500_000,
    dueDate: daysAgo(80),
    status: "settled",
  },
  {
    id: "DUE-REG004",
    bookingId: "BKG-REG004",
    head: "booking-amount",
    totalPayable: 4_200_000,
    paidAmount: 4_200_000,
    dueDate: daysAgo(110),
    status: "settled",
  },
  {
    id: "DUE-REG005",
    bookingId: "BKG-REG005",
    head: "booking-amount",
    totalPayable: 3_850_000,
    paidAmount: 3_850_000,
    dueDate: daysAgo(70),
    status: "settled",
  },
];

export const SEED_REG_ALLOTMENT_LETTERS: AllotmentLetter[] = [
  { id: "ALT-REG001", bookingId: "BKG-REG001", version: 1, status: "issued", issuedAt: daysAgo(160), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-REG002", bookingId: "BKG-REG002", version: 1, status: "issued", issuedAt: daysAgo(155), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-REG003", bookingId: "BKG-REG003", version: 1, status: "issued", issuedAt: daysAgo(140), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-REG004", bookingId: "BKG-REG004", version: 1, status: "issued", issuedAt: daysAgo(170), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-REG005", bookingId: "BKG-REG005", version: 1, status: "issued", issuedAt: daysAgo(130), issuedBy: "Housing/Estate Officer" },
];

/** F09-002 deeds carried into the F09-003 demo, already at their approved (or under-review) outcome — this module doesn't yet have an approval-routing screen, so approved rows land here pre-approved, matching the F09-001 allotment-issue shortcut. */
export const SEED_REG_SALE_DEEDS: SaleDeed[] = [
  {
    id: "DEED-REG001",
    bookingId: "BKG-REG001",
    allotmentId: "ALT-REG001",
    version: 1,
    measurements: { carpetAreaSqft: 1120, builtUpAreaSqft: 1280 },
    status: "approved",
    approvalHistory: [
      { id: "APR-REG001-1", action: "submitted", actor: "Registration Section", at: daysAgo(45) },
      { id: "APR-REG001-2", action: "approved", actor: "Housing Officer", at: daysAgo(40) },
    ],
  },
  {
    id: "DEED-REG002",
    bookingId: "BKG-REG002",
    allotmentId: "ALT-REG002",
    version: 1,
    measurements: { carpetAreaSqft: 980, builtUpAreaSqft: 1120 },
    status: "approved",
    approvalHistory: [
      { id: "APR-REG002-1", action: "submitted", actor: "Registration Section", at: daysAgo(20) },
      { id: "APR-REG002-2", action: "approved", actor: "Housing Officer", at: daysAgo(15) },
    ],
  },
  {
    id: "DEED-REG003",
    bookingId: "BKG-REG003",
    allotmentId: "ALT-REG003",
    version: 1,
    measurements: { carpetAreaSqft: 1350, builtUpAreaSqft: 1540 },
    status: "approved",
    approvalHistory: [
      { id: "APR-REG003-1", action: "submitted", actor: "Registration Section", at: daysAgo(8) },
      { id: "APR-REG003-2", action: "approved", actor: "Housing Officer", at: daysAgo(4) },
    ],
  },
  // Still under review — excluded from the registration worklist.
  {
    id: "DEED-REG004",
    bookingId: "BKG-REG004",
    allotmentId: "ALT-REG004",
    version: 1,
    measurements: { carpetAreaSqft: 1250, builtUpAreaSqft: 1420 },
    status: "under-review",
    approvalHistory: [{ id: "APR-REG004-1", action: "submitted", actor: "Registration Section", at: daysAgo(10) }],
  },
  // Approved, but already has a registration record — excluded, no longer pending.
  {
    id: "DEED-REG005",
    bookingId: "BKG-REG005",
    allotmentId: "ALT-REG005",
    version: 1,
    measurements: { carpetAreaSqft: 1120, builtUpAreaSqft: 1280 },
    status: "approved",
    approvalHistory: [
      { id: "APR-REG005-1", action: "submitted", actor: "Registration Section", at: daysAgo(60) },
      { id: "APR-REG005-2", action: "approved", actor: "Housing Officer", at: daysAgo(55) },
    ],
  },
];

/** BKG-REG005's registration is already recorded — demonstrates the worklist excluding a booking once registration is on file. */
export const SEED_REGISTRATION_RECORDS: RegistrationRecord[] = [
  {
    id: "REG-0001",
    bookingId: "BKG-REG005",
    deedId: "DEED-REG005",
    status: "completed",
    registrationNumber: "SRO-2026-004521",
    registrationDate: daysAgo(30),
    documentNumber: "DOC-9981",
    bookNumber: "BK-14",
    sroName: "Sub-Registrar, Bengaluru South",
    stampDuty: 245_000,
    registrationCharges: 12_500,
    registeredDeedUrl: "mock://registered-deeds/REG-0001.pdf",
    citizenReleased: true,
    completedAt: daysAgo(30),
  },
];

/**
 * Own dedicated bookings for F09-004's Possession Worklist: three
 * registration-completed cases with no possession record yet (eligible),
 * one still registration-pending (excluded — hasn't cleared F09-003 yet),
 * and one registration-completed case that already has a possession record
 * (excluded — no longer pending).
 */
export const SEED_POSS_APPLICATIONS: Application[] = [
  {
    id: "APP-POSS001",
    citizenId: "CIT-7001",
    unitId: "UNIT-2003",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Rekha Subramani",
      mobile: "9833300001",
      address: { line1: "19, Basaveshwaranagar", city: "Bengaluru", state: "Karnataka", pincode: "560079" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(260),
    updatedAt: daysAgo(250),
  },
  {
    id: "APP-POSS002",
    citizenId: "CIT-7002",
    unitId: "UNIT-2004",
    channel: "online",
    status: "approved",
    financingMode: "home-loan",
    applicant: {
      fullName: "Vinod Chandran",
      mobile: "9833300002",
      address: { line1: "33, Kammanahalli", city: "Bengaluru", state: "Karnataka", pincode: "560084" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(255),
    updatedAt: daysAgo(245),
  },
  {
    id: "APP-POSS003",
    citizenId: "CIT-7003",
    unitId: "UNIT-2001",
    channel: "officer-assisted",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Divya Menon",
      mobile: "9833300003",
      address: { line1: "4, Domlur Layout", city: "Bengaluru", state: "Karnataka", pincode: "560071" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(240),
    updatedAt: daysAgo(230),
  },
  {
    id: "APP-POSS004",
    citizenId: "CIT-7004",
    unitId: "UNIT-2002",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Harish Bhat",
      mobile: "9833300004",
      address: { line1: "51, Sanjaynagar", city: "Bengaluru", state: "Karnataka", pincode: "560094" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(270),
    updatedAt: daysAgo(260),
  },
  {
    id: "APP-POSS005",
    citizenId: "CIT-7005",
    unitId: "UNIT-2003",
    channel: "online",
    status: "approved",
    financingMode: "regular",
    applicant: {
      fullName: "Nandini Iyer",
      mobile: "9833300005",
      address: { line1: "17, Cox Town", city: "Bengaluru", state: "Karnataka", pincode: "560005" },
    },
    documents: [],
    declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
    createdAt: daysAgo(230),
    updatedAt: daysAgo(220),
  },
];

export const SEED_POSS_BOOKINGS: Booking[] = [
  {
    id: "BKG-POSS001",
    applicationId: "APP-POSS001",
    unitId: "UNIT-2003",
    citizenId: "CIT-7001",
    bookingDate: daysAgo(250),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-POSS002",
    applicationId: "APP-POSS002",
    unitId: "UNIT-2004",
    citizenId: "CIT-7002",
    bookingDate: daysAgo(245),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  {
    id: "BKG-POSS003",
    applicationId: "APP-POSS003",
    unitId: "UNIT-2001",
    citizenId: "CIT-7003",
    bookingDate: daysAgo(230),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Registration still pending — excluded, hasn't cleared F09-003 yet.
  {
    id: "BKG-POSS004",
    applicationId: "APP-POSS004",
    unitId: "UNIT-2002",
    citizenId: "CIT-7004",
    bookingDate: daysAgo(260),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
  // Registration completed but possession already recorded — excluded, no longer pending.
  {
    id: "BKG-POSS005",
    applicationId: "APP-POSS005",
    unitId: "UNIT-2003",
    citizenId: "CIT-7005",
    bookingDate: daysAgo(220),
    balanceDuePeriodDays: 90,
    status: "confirmed",
  },
];

export const SEED_POSS_PAYMENT_DUES: PaymentDue[] = [
  {
    id: "DUE-POSS001",
    bookingId: "BKG-POSS001",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(160),
    status: "settled",
  },
  {
    id: "DUE-POSS002",
    bookingId: "BKG-POSS002",
    head: "booking-amount",
    totalPayable: 4_500_000,
    paidAmount: 4_500_000,
    dueDate: daysAgo(155),
    status: "settled",
  },
  {
    id: "DUE-POSS003",
    bookingId: "BKG-POSS003",
    head: "booking-amount",
    totalPayable: 3_850_000,
    paidAmount: 3_850_000,
    dueDate: daysAgo(140),
    status: "settled",
  },
  {
    id: "DUE-POSS004",
    bookingId: "BKG-POSS004",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(170),
    status: "settled",
  },
  {
    id: "DUE-POSS005",
    bookingId: "BKG-POSS005",
    head: "booking-amount",
    totalPayable: 3_600_000,
    paidAmount: 3_600_000,
    dueDate: daysAgo(130),
    status: "settled",
  },
];

export const SEED_POSS_ALLOTMENT_LETTERS: AllotmentLetter[] = [
  { id: "ALT-POSS001", bookingId: "BKG-POSS001", version: 1, status: "issued", issuedAt: daysAgo(240), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-POSS002", bookingId: "BKG-POSS002", version: 1, status: "issued", issuedAt: daysAgo(235), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-POSS003", bookingId: "BKG-POSS003", version: 1, status: "issued", issuedAt: daysAgo(220), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-POSS004", bookingId: "BKG-POSS004", version: 1, status: "issued", issuedAt: daysAgo(250), issuedBy: "Housing/Estate Officer" },
  { id: "ALT-POSS005", bookingId: "BKG-POSS005", version: 1, status: "issued", issuedAt: daysAgo(210), issuedBy: "Housing/Estate Officer" },
];

/** Approved deeds backing the F09-004 demo bookings — every possession case starts from an already-approved, already-registered deed. */
export const SEED_POSS_SALE_DEEDS: SaleDeed[] = [
  {
    id: "DEED-POSS001",
    bookingId: "BKG-POSS001",
    allotmentId: "ALT-POSS001",
    version: 1,
    measurements: { carpetAreaSqft: 1080, builtUpAreaSqft: 1230 },
    status: "approved",
    approvalHistory: [
      { id: "APR-POSS001-1", action: "submitted", actor: "Registration Section", at: daysAgo(150) },
      { id: "APR-POSS001-2", action: "approved", actor: "Housing Officer", at: daysAgo(145) },
    ],
  },
  {
    id: "DEED-POSS002",
    bookingId: "BKG-POSS002",
    allotmentId: "ALT-POSS002",
    version: 1,
    measurements: { carpetAreaSqft: 1420, builtUpAreaSqft: 1610 },
    status: "approved",
    approvalHistory: [
      { id: "APR-POSS002-1", action: "submitted", actor: "Registration Section", at: daysAgo(145) },
      { id: "APR-POSS002-2", action: "approved", actor: "Housing Officer", at: daysAgo(140) },
    ],
  },
  {
    id: "DEED-POSS003",
    bookingId: "BKG-POSS003",
    allotmentId: "ALT-POSS003",
    version: 1,
    measurements: { carpetAreaSqft: 1150, builtUpAreaSqft: 1310 },
    status: "approved",
    approvalHistory: [
      { id: "APR-POSS003-1", action: "submitted", actor: "Registration Section", at: daysAgo(130) },
      { id: "APR-POSS003-2", action: "approved", actor: "Housing Officer", at: daysAgo(125) },
    ],
  },
  {
    id: "DEED-POSS004",
    bookingId: "BKG-POSS004",
    allotmentId: "ALT-POSS004",
    version: 1,
    measurements: { carpetAreaSqft: 990, builtUpAreaSqft: 1130 },
    status: "approved",
    approvalHistory: [
      { id: "APR-POSS004-1", action: "submitted", actor: "Registration Section", at: daysAgo(160) },
      { id: "APR-POSS004-2", action: "approved", actor: "Housing Officer", at: daysAgo(155) },
    ],
  },
  {
    id: "DEED-POSS005",
    bookingId: "BKG-POSS005",
    allotmentId: "ALT-POSS005",
    version: 1,
    measurements: { carpetAreaSqft: 1080, builtUpAreaSqft: 1230 },
    status: "approved",
    approvalHistory: [
      { id: "APR-POSS005-1", action: "submitted", actor: "Registration Section", at: daysAgo(120) },
      { id: "APR-POSS005-2", action: "approved", actor: "Housing Officer", at: daysAgo(115) },
    ],
  },
];

/** Registration outcomes for the F09-004 demo bookings — all but BKG-POSS004 are registration-completed, which is the eligibility gate for the possession worklist. */
export const SEED_POSS_REGISTRATION_RECORDS: RegistrationRecord[] = [
  {
    id: "REG-POSS001",
    bookingId: "BKG-POSS001",
    deedId: "DEED-POSS001",
    status: "completed",
    registrationNumber: "SRO-2026-001120",
    registrationDate: daysAgo(35),
    documentNumber: "DOC-1120",
    bookNumber: "BK-21",
    sroName: "Sub-Registrar, Bengaluru East",
    stampDuty: 210_000,
    registrationCharges: 11_000,
    registeredDeedUrl: "mock://registered-deeds/REG-POSS001.pdf",
    citizenReleased: true,
    completedAt: daysAgo(35),
  },
  {
    id: "REG-POSS002",
    bookingId: "BKG-POSS002",
    deedId: "DEED-POSS002",
    status: "completed",
    registrationNumber: "SRO-2026-001188",
    registrationDate: daysAgo(18),
    documentNumber: "DOC-1188",
    bookNumber: "BK-23",
    sroName: "Sub-Registrar, Bengaluru East",
    stampDuty: 275_000,
    registrationCharges: 14_200,
    registeredDeedUrl: "mock://registered-deeds/REG-POSS002.pdf",
    citizenReleased: true,
    completedAt: daysAgo(18),
  },
  {
    id: "REG-POSS003",
    bookingId: "BKG-POSS003",
    deedId: "DEED-POSS003",
    status: "completed",
    registrationNumber: "SRO-2026-001204",
    registrationDate: daysAgo(6),
    documentNumber: "DOC-1204",
    bookNumber: "BK-24",
    sroName: "Sub-Registrar, Bengaluru South",
    stampDuty: 225_000,
    registrationCharges: 11_800,
    registeredDeedUrl: "mock://registered-deeds/REG-POSS003.pdf",
    citizenReleased: true,
    completedAt: daysAgo(6),
  },
  // Still pending — excluded from the possession worklist.
  {
    id: "REG-POSS004",
    bookingId: "BKG-POSS004",
    deedId: "DEED-POSS004",
    status: "pending",
    registrationNumber: "SRO-2026-001099",
    registrationDate: daysAgo(15),
  },
  // Registration-completed and already possession-recorded — excluded, no longer pending.
  {
    id: "REG-POSS005",
    bookingId: "BKG-POSS005",
    deedId: "DEED-POSS005",
    status: "completed",
    registrationNumber: "SRO-2026-001077",
    registrationDate: daysAgo(45),
    documentNumber: "DOC-1077",
    bookNumber: "BK-19",
    sroName: "Sub-Registrar, Bengaluru South",
    stampDuty: 205_000,
    registrationCharges: 10_500,
    registeredDeedUrl: "mock://registered-deeds/REG-POSS005.pdf",
    citizenReleased: true,
    completedAt: daysAgo(45),
  },
];

/** BKG-POSS005's possession is already recorded — demonstrates the worklist excluding a booking once handover is on file. */
export const SEED_POSSESSION_RECORDS: PossessionRecord[] = [
  {
    id: "POSS-0001",
    bookingId: "BKG-POSS005",
    registrationRecordId: "REG-POSS005",
    status: "completed",
    possessionLetterNumber: "PL-2026-0091",
    possessionDate: daysAgo(20),
    acknowledgementUrl: "mock://acknowledgements/POSS-0001.pdf",
    citizenReleased: true,
  },
];
