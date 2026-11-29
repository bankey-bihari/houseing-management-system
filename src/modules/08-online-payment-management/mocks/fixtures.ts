/** Fixtures — F08-004 Due Reminder Queue and F08-005 Reconciliation demo data. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { PaymentAttempt, PaymentDue, ReconciliationDisposition, PaymentReminderEvent } from "@/domain/types";

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86_400_000).toISOString();
}

/**
 * Module 07's own SEED_PAYMENT_DUES only ever raises the "booking-amount"
 * head, and its one still-open due (DUE-DEMO002) falls ~70 days out — well
 * outside every reminder window. These add upcoming, overdue, and
 * multi-stage-overdue dues against the same demo bookings, on heads Module
 * 07 never touches, so the reminder queue (F08-004) has real rows to show.
 */
export const SEED_REMINDER_DUES: PaymentDue[] = [
  {
    id: "DUE-DEMO010",
    bookingId: "BKG-DEMO002",
    head: "gst",
    totalPayable: 18_000,
    paidAmount: 0,
    dueDate: daysFromNow(3),
    status: "pending",
  },
  {
    id: "DUE-DEMO011",
    bookingId: "BKG-DEMO002",
    head: "registration",
    totalPayable: 25_000,
    paidAmount: 0,
    dueDate: daysAgo(10),
    status: "pending",
  },
  {
    id: "DUE-DEMO012",
    bookingId: "BKG-DEMO003",
    head: "maintenance",
    totalPayable: 12_000,
    paidAmount: 0,
    dueDate: daysAgo(20),
    status: "pending",
  },
];

/**
 * Prior reminder-stage attempts against the dues above — one already-sent
 * pair, one failed delivery, one suppressed send — so the queue's
 * eligibility flag (a stage only counts as "already sent" once a "sent"
 * event exists for it) and the suppressed/failed review both have real rows.
 */
export const SEED_REMINDER_EVENTS: PaymentReminderEvent[] = [
  {
    id: "RMD-DEMO001",
    dueId: "DUE-DEMO011",
    bookingId: "BKG-DEMO002",
    stage: "T-7",
    status: "sent",
    triggeredAt: daysAgo(17),
  },
  {
    id: "RMD-DEMO002",
    dueId: "DUE-DEMO011",
    bookingId: "BKG-DEMO002",
    stage: "T+1",
    status: "sent",
    triggeredAt: daysAgo(9),
  },
  {
    id: "RMD-DEMO003",
    dueId: "DUE-DEMO012",
    bookingId: "BKG-DEMO003",
    stage: "T+1",
    status: "failed",
    triggeredAt: daysAgo(19),
    reason: "SMS gateway timeout — citizen mobile unreachable.",
  },
  {
    id: "RMD-DEMO004",
    dueId: "DUE-DEMO010",
    bookingId: "BKG-DEMO002",
    stage: "T-7",
    status: "suppressed",
    triggeredAt: daysAgo(1),
    reason: "Duplicate-send guard — an identical GST reminder was already queued for this booking today.",
  },
];

/**
 * F08-005 demo exceptions. Every attempt Modules 07/08 themselves create is
 * internally consistent (the mock gateways post exactly what they collect),
 * so there's nothing for reconciliation to catch by default. These add one
 * of each real-world mismatch instead: a duplicate gateway settlement (two
 * successful attempts against one due, but the ledger only posted once), a
 * declined attempt with no settlement to reconcile against, and a checkout
 * interrupted before its callback ever landed.
 */
export const SEED_RECONCILIATION_DUES: PaymentDue[] = [
  {
    id: "DUE-DEMO013",
    bookingId: "BKG-DEMO003",
    head: "other",
    totalPayable: 8_000,
    paidAmount: 8_000,
    dueDate: daysAgo(5),
    status: "settled",
  },
];

export const SEED_RECONCILIATION_ATTEMPTS: PaymentAttempt[] = [
  // Duplicate: gateway shows two successful settlements against DUE-DEMO013, but the ledger only posted one.
  {
    id: "PAY-DEMO101",
    bookingId: "BKG-DEMO003",
    dueId: "DUE-DEMO013",
    amount: 8_000,
    method: "full",
    gatewayRef: "GW-REF-DEMO101",
    status: "success",
    initiatedAt: daysAgo(5),
    settledAt: daysAgo(5),
  },
  {
    id: "PAY-DEMO102",
    bookingId: "BKG-DEMO003",
    dueId: "DUE-DEMO013",
    amount: 8_000,
    method: "full",
    gatewayRef: "GW-REF-DEMO102",
    status: "success",
    initiatedAt: daysAgo(5),
    settledAt: daysAgo(5),
  },
  // Unmatched: the gateway declined this GST attempt outright — no settlement exists to reconcile.
  {
    id: "PAY-DEMO103",
    bookingId: "BKG-DEMO002",
    dueId: "DUE-DEMO010",
    amount: 18_000,
    method: "full",
    status: "failed",
    initiatedAt: daysAgo(2),
  },
  // Pending: raised, never resolved — the citizen closed the tab mid-checkout, so the mock's callback timer never fired.
  {
    id: "PAY-DEMO104",
    bookingId: "BKG-DEMO002",
    dueId: "DUE-DEMO011",
    amount: 25_000,
    method: "full",
    status: "pending",
    initiatedAt: daysAgo(3),
  },
];

export const SEED_RECONCILIATION_DISPOSITIONS: ReconciliationDisposition[] = [
  {
    id: "RECON-DEMO001",
    attemptId: "PAY-DEMO103",
    status: "monitoring",
    owner: "Accounts Officer",
    notes: "Gateway declined the GST payment — citizen notified to retry from My Payments.",
    updatedAt: daysAgo(1),
    updatedBy: "Accounts Officer",
  },
];
