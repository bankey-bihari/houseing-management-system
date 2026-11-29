/** Fixtures — F05-001. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { Notification } from "@/domain/types";

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86_400_000).toISOString();
}

const FLAT_PRICE_SUMMARY = "2 BHK from Rs. 48.5 L; 3 BHK from Rs. 62 L, all-inclusive of GST and registration.";
const VILLA_PRICE_SUMMARY = "3 BHK Villa from Rs. 95 L, all-inclusive of GST and registration.";
const REQUIRED_DOCUMENTS = ["Identity proof", "Address proof", "PAN card", "Passport-size photograph"];
const PAYMENT_SCHEDULE =
  "10% booking amount at booking; 40% on allotment; 40% on registration; 10% on possession.";
const CANCELLATION_REFUND_POLICY =
  "Voluntary cancellation attracts a 10% deduction on the booking amount; balance refunded within 30 days.";
const TERMS_AND_CONDITIONS =
  "Allotment is subject to document verification and available inventory at the time of booking.";

/** Covers all four F05-001/F05-002 statuses, against `PRJ-0001`/`PRJ-0002` (both "published" — F05-001's eligibility rule). */
export const NOTIFICATIONS: Notification[] = [
  {
    id: "NOTIF-0001",
    projectId: "PRJ-0001",
    unitIds: ["UNIT-A201", "UNIT-A202", "UNIT-A301"],
    title: "Kaveri Nagar Phase II — Tower A Booking Notification",
    status: "published",
    bookingWindow: { opensAt: daysAgo(28), closesAt: daysFromNow(32) },
    priceSummary: FLAT_PRICE_SUMMARY,
    bookingAmount: 100_000,
    requiredDocuments: REQUIRED_DOCUMENTS,
    paymentSchedule: PAYMENT_SCHEDULE,
    cancellationRefundPolicy: CANCELLATION_REFUND_POLICY,
    termsAndConditions: TERMS_AND_CONDITIONS,
    history: [
      { id: "NOTIFH-0001-1", action: "Submitted for approval", actor: "Housing Estate Officer", at: daysAgo(30) },
      {
        id: "NOTIFH-0001-2",
        action: "Published",
        actor: "Housing Estate Officer",
        at: daysAgo(28),
        remarks: "Approved and released for the booking window.",
      },
    ],
    changeHistory: [
      {
        id: "NOTIFC-0001-1",
        action: "extend",
        status: "pending-approval",
        reason: "Slow initial uptake — extending the booking window by two weeks to widen citizen reach.",
        revisedBookingWindow: { opensAt: daysAgo(28), closesAt: daysFromNow(46) },
        requestedBy: "Housing Estate Officer",
        requestedAt: daysAgo(1),
      },
    ],
    createdAt: daysAgo(32),
    updatedAt: daysAgo(28),
  },
  {
    id: "NOTIF-0002",
    projectId: "PRJ-0002",
    unitIds: ["UNIT-2001", "UNIT-2002"],
    title: "Arkavathy Layout — Villa Booking Notification",
    status: "submitted",
    bookingWindow: { opensAt: daysFromNow(5), closesAt: daysFromNow(65) },
    priceSummary: VILLA_PRICE_SUMMARY,
    bookingAmount: 200_000,
    requiredDocuments: REQUIRED_DOCUMENTS.slice(0, 3),
    paymentSchedule: PAYMENT_SCHEDULE,
    cancellationRefundPolicy: CANCELLATION_REFUND_POLICY,
    termsAndConditions: TERMS_AND_CONDITIONS,
    history: [{ id: "NOTIFH-0002-1", action: "Submitted for approval", actor: "Housing Estate Officer", at: daysAgo(2) }],
    changeHistory: [],
    createdAt: daysAgo(4),
    updatedAt: daysAgo(2),
  },
  {
    id: "NOTIF-0003",
    projectId: "PRJ-0001",
    unitIds: ["UNIT-A401", "UNIT-B201"],
    title: "Kaveri Nagar Phase II — Tower A/B Second Release",
    status: "draft",
    bookingWindow: { opensAt: daysFromNow(15), closesAt: daysFromNow(75) },
    priceSummary: "2 BHK from Rs. 49 L; 3 BHK from Rs. 63 L, all-inclusive of GST and registration.",
    bookingAmount: 100_000,
    requiredDocuments: REQUIRED_DOCUMENTS,
    paymentSchedule: PAYMENT_SCHEDULE,
    cancellationRefundPolicy: CANCELLATION_REFUND_POLICY,
    termsAndConditions: TERMS_AND_CONDITIONS,
    history: [],
    changeHistory: [],
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    id: "NOTIF-0004",
    projectId: "PRJ-0002",
    unitIds: ["UNIT-2003", "UNIT-2004"],
    title: "Arkavathy Layout — First Release (Closed)",
    status: "withdrawn",
    bookingWindow: { opensAt: daysAgo(120), closesAt: daysAgo(60) },
    priceSummary: "3 BHK Villa from Rs. 92 L, all-inclusive of GST and registration.",
    bookingAmount: 200_000,
    requiredDocuments: REQUIRED_DOCUMENTS.slice(0, 3),
    paymentSchedule: PAYMENT_SCHEDULE,
    cancellationRefundPolicy: CANCELLATION_REFUND_POLICY,
    termsAndConditions: TERMS_AND_CONDITIONS,
    history: [
      { id: "NOTIFH-0004-1", action: "Submitted for approval", actor: "Housing Estate Officer", at: daysAgo(122) },
      { id: "NOTIFH-0004-2", action: "Published", actor: "Housing Estate Officer", at: daysAgo(120) },
      {
        id: "NOTIFH-0004-3",
        action: "Withdrawn",
        actor: "Housing Estate Officer",
        at: daysAgo(58),
        remarks: "Booking window closed; inventory exhausted.",
      },
    ],
    changeHistory: [
      {
        id: "NOTIFC-0004-1",
        action: "withdraw",
        status: "approved",
        reason: "Booking window closed; inventory exhausted.",
        requestedBy: "Housing Estate Officer",
        requestedAt: daysAgo(59),
        decidedBy: "Approver",
        decidedAt: daysAgo(58),
        decisionRemarks: "Concurred — no further bookings possible.",
      },
    ],
    createdAt: daysAgo(125),
    updatedAt: daysAgo(58),
  },
];
