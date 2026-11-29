import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  Application,
  Booking,
  PaymentAttempt,
  PaymentDue,
  PaymentReceiptEvent,
  PaymentReminderEvent,
  ReconciliationDisposition,
} from "@/domain/types";
import { currentReminderStage, daysUntilDue, outstandingBalance, type ReminderStage } from "@/domain/calculations";
import {
  SEED_RECONCILIATION_ATTEMPTS,
  SEED_RECONCILIATION_DISPOSITIONS,
  SEED_RECONCILIATION_DUES,
  SEED_REMINDER_DUES,
  SEED_REMINDER_EVENTS,
} from "./fixtures";

db.table<PaymentDue>("paymentDues").seed(SEED_REMINDER_DUES);
db.table<PaymentReminderEvent>("paymentReminders").seed(SEED_REMINDER_EVENTS);
db.table<PaymentDue>("paymentDues").seed(SEED_RECONCILIATION_DUES);
db.table<PaymentAttempt>("paymentAttempts").seed(SEED_RECONCILIATION_ATTEMPTS);
db.table<ReconciliationDisposition>("reconciliationDispositions").seed(SEED_RECONCILIATION_DISPOSITIONS);

function newPaymentId(): string {
  return `PAY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export interface BookingDuesLedger {
  booking: Booking;
  application?: Application;
  dues: PaymentDue[];
  totalPayable: number;
  totalPaid: number;
  totalOutstanding: number;
}

/**
 * F08-001 — Payment Dues Ledger & Heads. Reads the `paymentDues` table Module
 * 07 already seeds/writes into (SEED_PAYMENT_DUES, and every
 * `bookingsGateway.createWithPayment` call) rather than owning a second copy
 * of the same rows — this module's own fixtures/seeding start at F08-002.
 */
export const duesGateway = {
  /** Every booking's payment-head schedule, newest booking first, joined with its originating application for applicant display. */
  async list(): Promise<BookingDuesLedger[]> {
    await delay(LATENCY.read);
    const bookings = db
      .table<Booking>("bookings")
      .list()
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
    const allDues = db.table<PaymentDue>("paymentDues").list();

    return bookings.map((booking) => {
      const dues = allDues
        .filter((due) => due.bookingId === booking.id)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return {
        booking,
        application: db.table<Application>("applications").get(booking.applicationId),
        dues,
        totalPayable: dues.reduce((sum, due) => sum + due.totalPayable, 0),
        totalPaid: dues.reduce((sum, due) => sum + due.paidAmount, 0),
        totalOutstanding: dues.reduce((sum, due) => sum + outstandingBalance(due), 0),
      };
    });
  },

  /** "Citizen sees own ledger only" (F08-001 Security) — scoped variant for a future citizen-portal view. */
  async listByCitizen(citizenId: string): Promise<BookingDuesLedger[]> {
    const all = await this.list();
    return all.filter((row) => row.booking.citizenId === citizenId);
  },
};

/**
 * F08-002 — Online Payment Checkout & Status. Models Module 13's gateway
 * handoff as two separate steps rather than one resolved call: `initiate`
 * raises a "pending" attempt immediately (checkout started), `resolve`
 * settles it to success/failed after a deliberate delay the screen renders
 * as a visible "processing" state — BHMS must not mark a payment successful
 * until the (mocked) hub callback returns (F08-002 Business Rule), so there
 * is no code path that jumps straight to success.
 */
export const checkoutGateway = {
  /** Every outstanding due across the citizen's own bookings — "only eligible own outstanding dues are payable" (F08-002 Business Rule). */
  async listEligibleDues(citizenId: string): Promise<Array<{ due: PaymentDue; booking: Booking }>> {
    const ledger = await duesGateway.listByCitizen(citizenId);
    return ledger.flatMap((row) =>
      row.dues.filter((due) => outstandingBalance(due) > 0).map((due) => ({ due, booking: row.booking })),
    );
  },

  async getDue(dueId: string): Promise<{ due: PaymentDue; booking: Booking } | undefined> {
    await delay(LATENCY.read);
    const due = db.table<PaymentDue>("paymentDues").get(dueId);
    if (!due) return undefined;
    const booking = db.table<Booking>("bookings").get(due.bookingId);
    if (!booking) return undefined;
    return { due, booking };
  },

  /** Checkout initiated — workflow's "due selected → checkout initiated → pending" step. Amount is always the due's full outstanding balance; there's no user-editable amount ("cannot exceed the permitted payable amount" — F08-002 Business Rule). */
  async initiate(dueId: string): Promise<PaymentAttempt> {
    await delay(LATENCY.write);
    const due = db.table<PaymentDue>("paymentDues").get(dueId);
    if (!due) throw new Error(`No payment due ${dueId}`);
    const amount = outstandingBalance(due);
    if (amount <= 0) throw new Error(`Payment due ${dueId} has no outstanding balance`);
    return db.table<PaymentAttempt>("paymentAttempts").insert({
      id: newPaymentId(),
      bookingId: due.bookingId,
      dueId: due.id,
      amount,
      method: "full",
      status: "pending",
      initiatedAt: new Date().toISOString(),
    });
  },

  /**
   * Stands in for Module 13's return callback — resolves a pending attempt
   * to success (usual case) or, occasionally, failed, so the screen's
   * failure/retry path is real and reachable, not dead code. On success,
   * posts the settlement onto the due (workflow's "success ... → ledger
   * update"); a failed/pending outcome must never touch the due (Business
   * Rule).
   */
  async resolve(attemptId: string): Promise<PaymentAttempt> {
    await delay(LATENCY.write);
    const attempt = db.table<PaymentAttempt>("paymentAttempts").get(attemptId);
    if (!attempt) throw new Error(`No payment attempt ${attemptId}`);

    const outcome: PaymentAttempt["status"] = Math.random() < 0.85 ? "success" : "failed";
    const resolved = db.table<PaymentAttempt>("paymentAttempts").update(attemptId, {
      status: outcome,
      gatewayRef: outcome === "success" ? `GW-REF-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : undefined,
      settledAt: outcome === "success" ? new Date().toISOString() : undefined,
    });

    if (outcome === "success") {
      const due = db.table<PaymentDue>("paymentDues").get(attempt.dueId)!;
      const paidAmount = due.paidAmount + attempt.amount;
      db.table<PaymentDue>("paymentDues").update(due.id, {
        paidAmount,
        status: paidAmount >= due.totalPayable ? "settled" : "partial",
      });
    }

    return resolved;
  },
};

export interface PaymentReceiptRecord {
  attempt: PaymentAttempt;
  due?: PaymentDue;
  booking?: Booking;
  application?: Application;
}

/**
 * F08-003 — Payment Receipts & History. A receipt has no table of its own —
 * "receipt amount equals the settled payment allocation" (F08-003
 * Calculations) means the settled PaymentAttempt row *is* the receipt's
 * source of truth; `receiptHistory` on that same row is the reprint/download
 * audit trail (Business Rule: issued receipt values are immutable, so
 * downloading again only appends an event, never rewrites the attempt).
 */
export const receiptGateway = {
  async get(paymentId: string): Promise<PaymentReceiptRecord | undefined> {
    await delay(LATENCY.read);
    const attempt = db.table<PaymentAttempt>("paymentAttempts").get(paymentId);
    if (!attempt) return undefined;
    const booking = db.table<Booking>("bookings").get(attempt.bookingId);
    return {
      attempt,
      due: db.table<PaymentDue>("paymentDues").get(attempt.dueId),
      booking,
      application: booking ? db.table<Application>("applications").get(booking.applicationId) : undefined,
    };
  },

  /** Preview/download action — "receipts are issued only for successful settled payments" (Business Rule). First call is the issue, every one after is a reprint. */
  async recordDownload(paymentId: string, downloadedBy: string): Promise<PaymentAttempt> {
    await delay(LATENCY.write);
    const attempt = db.table<PaymentAttempt>("paymentAttempts").get(paymentId);
    if (!attempt) throw new Error(`No payment attempt ${paymentId}`);
    if (attempt.status !== "success") throw new Error("Receipts are issued only for successful settled payments.");

    const history = attempt.receiptHistory ?? [];
    const event: PaymentReceiptEvent = {
      id: `RCPT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      type: history.length === 0 ? "issue" : "reprint",
      downloadedAt: new Date().toISOString(),
      downloadedBy,
    };
    return db.table<PaymentAttempt>("paymentAttempts").update(paymentId, { receiptHistory: [...history, event] });
  },
};

export interface PaymentHistoryEntry {
  attempt: PaymentAttempt;
  due?: PaymentDue;
  booking: Booking;
}

/** F08-003 — Citizen: Payment History. Scoped read over `paymentAttempts` — no table of its own, same as `receiptGateway`. */
export const historyGateway = {
  /** Every payment attempt raised against the citizen's own bookings, newest first — "personal payment history" (Functional Capabilities). */
  async listByCitizen(citizenId: string): Promise<PaymentHistoryEntry[]> {
    await delay(LATENCY.read);
    const bookingById = new Map(
      db
        .table<Booking>("bookings")
        .list()
        .filter((booking) => booking.citizenId === citizenId)
        .map((booking) => [booking.id, booking]),
    );
    return db
      .table<PaymentAttempt>("paymentAttempts")
      .list()
      .filter((attempt) => bookingById.has(attempt.bookingId))
      .sort((a, b) => b.initiatedAt.localeCompare(a.initiatedAt))
      .map((attempt) => ({
        attempt,
        due: db.table<PaymentDue>("paymentDues").get(attempt.dueId),
        booking: bookingById.get(attempt.bookingId)!,
      }));
  },
};

export interface PaymentAttemptRecord {
  attempt: PaymentAttempt;
  due?: PaymentDue;
  booking?: Booking;
  application?: Application;
}

/** F08-002 — Payment Attempt History (officer side). Every attempt across every booking — Accounts' register, unlike `historyGateway`'s citizen-scoped view of the same table. */
export const attemptsGateway = {
  async list(): Promise<PaymentAttemptRecord[]> {
    await delay(LATENCY.read);
    return db
      .table<PaymentAttempt>("paymentAttempts")
      .list()
      .sort((a, b) => b.initiatedAt.localeCompare(a.initiatedAt))
      .map((attempt) => {
        const booking = db.table<Booking>("bookings").get(attempt.bookingId);
        return {
          attempt,
          due: db.table<PaymentDue>("paymentDues").get(attempt.dueId),
          booking,
          application: booking ? db.table<Application>("applications").get(booking.applicationId) : undefined,
        };
      });
  },
};

export interface ReminderQueueRow {
  due: PaymentDue;
  booking?: Booking;
  application?: Application;
  daysToDue: number;
  /** Most advanced reminder window reached as of now — undefined if even the earliest (7-days-before) window hasn't opened. */
  stage?: ReminderStage;
  /** `stage` is set and no "sent" event exists for it yet — "duplicate-send prevention" never blocks a stage that's never gone out (Business Rule). */
  eligible: boolean;
  events: PaymentReminderEvent[];
}

/**
 * F08-004 — Payment Due Reminders. Reminder windows/stages are derived
 * purely from each due's date (`currentReminderStage`, domain/calculations)
 * — never stored — while `paymentReminders` only records what actually
 * happened at a stage (sent/failed/suppressed), so a stage's eligibility is
 * always recomputed against today's date rather than read off a flag.
 */
export const reminderGateway = {
  /** Every open (unpaid/part-paid) due, most overdue first, with its reminder stage, eligibility, and event history. */
  async listQueue(): Promise<ReminderQueueRow[]> {
    await delay(LATENCY.read);
    const events = db.table<PaymentReminderEvent>("paymentReminders").list();

    return db
      .table<PaymentDue>("paymentDues")
      .list()
      .filter((due) => due.status !== "settled")
      .map((due) => {
        const booking = db.table<Booking>("bookings").get(due.bookingId);
        const stage = currentReminderStage(due.dueDate);
        const dueEvents = events
          .filter((event) => event.dueId === due.id)
          .sort((a, b) => b.triggeredAt.localeCompare(a.triggeredAt));
        const alreadySent = !!stage && dueEvents.some((event) => event.stage === stage.id && event.status === "sent");
        return {
          due,
          booking,
          application: booking ? db.table<Application>("applications").get(booking.applicationId) : undefined,
          daysToDue: daysUntilDue(due.dueDate),
          stage,
          eligible: !!stage && !alreadySent,
          events: dueEvents,
        };
      })
      .sort((a, b) => a.daysToDue - b.daysToDue);
  },
};

export type ReconciliationMatchStatus = "matched" | "unmatched" | "duplicate" | "pending";

export interface ReconciliationRow {
  attempt: PaymentAttempt;
  due?: PaymentDue;
  booking?: Booking;
  application?: Application;
  matchStatus: ReconciliationMatchStatus;
  /** The due's ledger-posted amount (`PaymentDue.paidAmount`) as of now — shared across every attempt against that due. */
  ledgerPosted: number;
  /** Sum of this due's successful attempts minus `ledgerPosted` — positive means the gateway shows more collected than the ledger posted (duplicate/overcollection); negative means the reverse. Zero for a failed/pending attempt's own row (it never reached the ledger). */
  variance: number;
  disposition?: ReconciliationDisposition;
}

/**
 * F08-005 — Accounts Reconciliation Views. Compares `paymentAttempts`
 * against `paymentDues`' ledger postings — the same tables F08-001/002/003
 * already read — rather than owning a parallel settlement record. Match
 * status is always recomputed here, never stored (Business Rule: "the view
 * does not change gateway settlement data").
 */
export const reconciliationGateway = {
  async list(): Promise<ReconciliationRow[]> {
    await delay(LATENCY.read);
    const attempts = db.table<PaymentAttempt>("paymentAttempts").list();
    const dispositionByAttemptId = new Map(
      db
        .table<ReconciliationDisposition>("reconciliationDispositions")
        .list()
        .map((disposition) => [disposition.attemptId, disposition]),
    );

    // Successful attempts grouped by due — the basis for detecting a
    // duplicate/overcollected or shortfall settlement per due.
    const successByDue = new Map<string, PaymentAttempt[]>();
    for (const attempt of attempts) {
      if (attempt.status !== "success") continue;
      const group = successByDue.get(attempt.dueId) ?? [];
      group.push(attempt);
      successByDue.set(attempt.dueId, group);
    }

    return attempts
      .map((attempt) => {
        const due = db.table<PaymentDue>("paymentDues").get(attempt.dueId);
        const booking = db.table<Booking>("bookings").get(attempt.bookingId);
        const ledgerPosted = due?.paidAmount ?? 0;
        const sumSuccess = (successByDue.get(attempt.dueId) ?? []).reduce((sum, a) => sum + a.amount, 0);
        const groupVariance = sumSuccess - ledgerPosted;

        let matchStatus: ReconciliationMatchStatus;
        if (attempt.status === "pending") matchStatus = "pending";
        else if (attempt.status === "failed") matchStatus = "unmatched";
        else if (groupVariance === 0) matchStatus = "matched";
        else matchStatus = groupVariance > 0 ? "duplicate" : "unmatched";

        return {
          attempt,
          due,
          booking,
          application: booking ? db.table<Application>("applications").get(booking.applicationId) : undefined,
          matchStatus,
          ledgerPosted,
          variance: attempt.status === "success" ? groupVariance : 0,
          disposition: dispositionByAttemptId.get(attempt.id),
        };
      })
      .sort((a, b) => b.attempt.initiatedAt.localeCompare(a.attempt.initiatedAt));
  },

  /** "Exceptions require recorded resolution action" (Business Rule) — upserts the Accounts disposition for one attempt. */
  async setDisposition(
    attemptId: string,
    input: { status: ReconciliationDisposition["status"]; owner?: string; notes: string },
    updatedBy: string,
  ): Promise<ReconciliationDisposition> {
    await delay(LATENCY.write);
    const table = db.table<ReconciliationDisposition>("reconciliationDispositions");
    const existing = table.list().find((d) => d.attemptId === attemptId);
    const now = new Date().toISOString();
    if (existing) return table.update(existing.id, { ...input, updatedAt: now, updatedBy });
    return table.insert({
      id: `RECON-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      attemptId,
      ...input,
      updatedAt: now,
      updatedBy,
    });
  },
};
