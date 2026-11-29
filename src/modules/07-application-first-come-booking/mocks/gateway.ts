import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  Application,
  ApplicantDetails,
  ApplicationDeclarations,
  Booking,
  BookingConfirmationDocument,
  BookingContentionEvent,
  NomineeDetails,
  PaymentAttempt,
  PaymentDue,
} from "@/domain/types";
import { balanceDueDate, FALLBACK_BALANCE_DUE_PERIOD_DAYS } from "@/domain/calculations";
import { systemParametersGateway } from "@/modules/02-master-data-system-configuration/mocks/gateway";
import {
  REQUIRED_DOCUMENT_TYPES,
  SEED_APPLICATIONS,
  SEED_BOOKING_CONFIRMATIONS,
  SEED_BOOKINGS,
  SEED_CONTENTION_EVENTS,
  SEED_PAYMENT_ATTEMPTS,
  SEED_PAYMENT_DUES,
} from "./fixtures";

db.table<Application>("applications").seed(SEED_APPLICATIONS);
db.table<Booking>("bookings").seed(SEED_BOOKINGS);
db.table<PaymentDue>("paymentDues").seed(SEED_PAYMENT_DUES);
db.table<PaymentAttempt>("paymentAttempts").seed(SEED_PAYMENT_ATTEMPTS);
db.table<BookingContentionEvent>("bookingContentionEvents").seed(SEED_CONTENTION_EVENTS);
db.table<BookingConfirmationDocument>("bookingConfirmations").seed(SEED_BOOKING_CONFIRMATIONS);

function newApplicationId(): string {
  return `APP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newBookingId(): string {
  return `BKG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newDueId(): string {
  return `DUE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newPaymentId(): string {
  return `PAY-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newDocId(): string {
  return `DOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newIssueId(): string {
  return `ISS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export const applicationsGateway = {
  /**
   * The wizard's entry point (F07-001). Returns the citizen's existing
   * application for this unit if one exists — draft (resumable draft, per
   * the spec's "saved-draft recovery" capability) or already submitted
   * (every later step re-reads through this same query) — otherwise creates
   * a fresh draft seeded with the document checklist. Matching on status
   * "draft" only would make every step past Review create a *second*
   * application the moment the first one stops being a draft.
   */
  async getOrCreateDraft(citizenId: string, unitId: string): Promise<Application> {
    await delay(LATENCY.read);
    const table = db.table<Application>("applications");
    const existing = table
      .list()
      .find((a) => a.citizenId === citizenId && a.unitId === unitId);
    if (existing) return existing;

    const now = new Date().toISOString();
    return table.insert({
      id: newApplicationId(),
      citizenId,
      unitId,
      channel: "online",
      status: "draft",
      // Seeded as already-complete — client-showcase prototype, not a real
      // upload/consent flow, so a fresh draft should look demo-ready as-is.
      documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({ ...d, status: "uploaded", fileName: "sample-document.pdf" })),
      declarations: { informationTrue: true, noOtherActiveApplication: true, termsAccepted: true },
      nominee: { name: "Priya Kumar", relation: "Spouse" },
      createdAt: now,
      updatedAt: now,
    });
  },

  async get(id: string): Promise<Application | undefined> {
    await delay(LATENCY.read);
    return db.table<Application>("applications").get(id);
  },

  /** Verification Queue (F07-003) — every submitted application awaiting officer scrutiny, oldest first. */
  async listForVerification(): Promise<Application[]> {
    await delay(LATENCY.read);
    return db
      .table<Application>("applications")
      .list()
      .filter((a) => a.status !== "draft")
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },

  /** "My Bookings" (F07-001's saved-draft recovery, citizen-scoped per F06-004). */
  async listByCitizen(citizenId: string): Promise<Application[]> {
    await delay(LATENCY.read);
    return db
      .table<Application>("applications")
      .list()
      .filter((a) => a.citizenId === citizenId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async update(id: string, patch: Partial<Application>): Promise<Application> {
    await delay(LATENCY.write);
    return db.table<Application>("applications").update(id, { ...patch, updatedAt: new Date().toISOString() });
  },

  /**
   * Review & Confirm's final action (F07-001) — draft -> submitted, then
   * straight to approved. The verification queue (F07-003) isn't built yet,
   * so this is a demo shortcut that skips it rather than stranding the
   * wizard on a status the rest of the app can't move off of; F07-004 still
   * gates booking creation on an approved application, satisfied here.
   */
  async submit(id: string): Promise<Application> {
    await delay(LATENCY.write);
    return db.table<Application>("applications").update(id, { status: "approved", updatedAt: new Date().toISOString() });
  },

  /**
   * F07-002 — Officer-Assisted Application Entry's submit action. Inserts an
   * officer-captured application, then routes it through the same `submit()`
   * status transition as an online application (spec: "must use the same
   * application status and approval path as online entry") rather than
   * duplicating that transition here.
   */
  async createAssisted(input: {
    citizenId: string;
    unitId: string;
    applicant: ApplicantDetails;
    nominee?: NomineeDetails;
    declarations: ApplicationDeclarations;
    documentTypesWithFiles: string[];
    enteredBy: string;
    operatorRemarks?: string;
  }): Promise<Application> {
    await delay(LATENCY.write);
    const table = db.table<Application>("applications");

    // Duplicate-active-application rule — a rejected prior attempt doesn't
    // block a fresh one, anything else in flight for this citizen+unit does.
    const duplicate = table
      .list()
      .find((a) => a.citizenId === input.citizenId && a.unitId === input.unitId && a.status !== "rejected");
    if (duplicate) {
      throw new Error(`This citizen already has an active application (${duplicate.id}) for this unit.`);
    }

    const now = new Date().toISOString();
    const created = table.insert({
      id: newApplicationId(),
      citizenId: input.citizenId,
      unitId: input.unitId,
      channel: "officer-assisted",
      status: "draft",
      applicant: input.applicant,
      nominee: input.nominee,
      documents: REQUIRED_DOCUMENT_TYPES.map((d) => ({
        ...d,
        status: input.documentTypesWithFiles.includes(d.type) ? "uploaded" : "pending",
      })),
      declarations: input.declarations,
      enteredBy: input.enteredBy,
      operatorRemarks: input.operatorRemarks,
      createdAt: now,
      updatedAt: now,
    });

    return this.submit(created.id);
  },
};

/** F07-004 / F08-002 — wizard step 4's payment and the booking it produces.
 * Co-located here (not under Module 08) because the citizen-facing checkout
 * lives inside this wizard; Module 08's own screens are still a placeholder. */
export const bookingsGateway = {
  async getByApplicationId(
    applicationId: string,
  ): Promise<{ booking: Booking; due: PaymentDue; attempt: PaymentAttempt } | null> {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").list().find((b) => b.applicationId === applicationId);
    // React Query's query functions may not resolve to undefined — null is
    // the "no booking yet" sentinel PaymentStep/BookingConfirmedStep check for.
    if (!booking) return null;
    const due = db.table<PaymentDue>("paymentDues").list().find((d) => d.bookingId === booking.id)!;
    const attempt = db.table<PaymentAttempt>("paymentAttempts").list().find((p) => p.bookingId === booking.id)!;
    return { booking, due, attempt };
  },

  /** Booking Detail (F07-004) — one booking joined with its application, due, and payment attempt. */
  async get(
    bookingId: string,
  ): Promise<{ booking: Booking; application: Application; due: PaymentDue; attempt: PaymentAttempt } | undefined> {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking) return undefined;
    return {
      booking,
      application: db.table<Application>("applications").get(booking.applicationId)!,
      due: db.table<PaymentDue>("paymentDues").list().find((d) => d.bookingId === booking.id)!,
      attempt: db.table<PaymentAttempt>("paymentAttempts").list().find((p) => p.bookingId === booking.id)!,
    };
  },

  /** Booking Register (F07-004) — every booking, newest first, joined with its originating application for applicant display. */
  async list(): Promise<Array<{ booking: Booking; application: Application }>> {
    await delay(LATENCY.read);
    const bookings = db
      .table<Booking>("bookings")
      .list()
      .sort((a, b) => b.bookingDate.localeCompare(a.bookingDate));
    return bookings.map((booking) => ({
      booking,
      application: db.table<Application>("applications").get(booking.applicationId)!,
    }));
  },

  /** "My Bookings" — every confirmed/cancelled booking the citizen holds, joined with its due and payment attempt. */
  async listByCitizen(
    citizenId: string,
  ): Promise<Array<{ booking: Booking; due: PaymentDue; attempt: PaymentAttempt }>> {
    await delay(LATENCY.read);
    const bookings = db.table<Booking>("bookings").list().filter((b) => b.citizenId === citizenId);
    return bookings.map((booking) => ({
      booking,
      due: db.table<PaymentDue>("paymentDues").list().find((d) => d.bookingId === booking.id)!,
      attempt: db.table<PaymentAttempt>("paymentAttempts").list().find((p) => p.bookingId === booking.id)!,
    }));
  },

  /**
   * Step 4's "Pay Now" action. `bookingAmount` is read from the unit's
   * pricing by the caller; `full` settles it in one shot, `half` settles
   * half now and leaves the rest outstanding against the same due, and
   * `bank-loan` settles it in full via the sanctioning bank rather than the
   * citizen's own payment instrument. All three are modeled as an
   * immediately-successful mock checkout — there is no real gateway here.
   */
  async createWithPayment(params: {
    applicationId: string;
    unitId: string;
    citizenId: string;
    bookingAmount: number;
    method: "full" | "half" | "bank-loan";
    bankName?: string;
    loanAmount?: number;
    parkingSlotIds?: string[];
  }): Promise<{ booking: Booking; due: PaymentDue; attempt: PaymentAttempt }> {
    await delay(LATENCY.write);
    const now = new Date().toISOString();

    const balanceDuePeriodParam = await systemParametersGateway.get("balance-due-period-days");
    const balanceDuePeriodDays = balanceDuePeriodParam?.value ?? FALLBACK_BALANCE_DUE_PERIOD_DAYS;

    const booking = db.table<Booking>("bookings").insert({
      id: newBookingId(),
      applicationId: params.applicationId,
      unitId: params.unitId,
      citizenId: params.citizenId,
      bookingDate: now,
      balanceDuePeriodDays,
      status: "confirmed",
      parkingSlotIds: params.parkingSlotIds,
    });

    const paidAmount = params.method === "half" ? Math.round(params.bookingAmount / 2) : params.bookingAmount;
    const due = db.table<PaymentDue>("paymentDues").insert({
      id: newDueId(),
      bookingId: booking.id,
      head: "booking-amount",
      totalPayable: params.bookingAmount,
      paidAmount,
      dueDate: balanceDueDate(booking).toISOString(),
      status: paidAmount >= params.bookingAmount ? "settled" : "partial",
    });

    const attempt = db.table<PaymentAttempt>("paymentAttempts").insert({
      id: newPaymentId(),
      bookingId: booking.id,
      dueId: due.id,
      amount: paidAmount,
      method: params.method,
      gatewayRef: `GW-REF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      status: "success",
      initiatedAt: now,
      settledAt: now,
      bankName: params.bankName,
      loanAmount: params.loanAmount,
    });

    // F07-006 — the confirmation artefact is created alongside the booking,
    // not-released until an officer releases the original copy.
    db.table<BookingConfirmationDocument>("bookingConfirmations").insert({
      id: newDocId(),
      bookingId: booking.id,
      status: "not-released",
      history: [],
    });

    return { booking, due, attempt };
  },
};

/** F07-005 — Booking Contention / Exception Resolution: concurrent-attempt outcomes and the duplicate-payment/booking exceptions among them. */
export const contentionGateway = {
  /** Every contention event, newest attempt first, joined with its originating application for applicant display. */
  async list(): Promise<Array<{ event: BookingContentionEvent; application: Application }>> {
    await delay(LATENCY.read);
    const events = db
      .table<BookingContentionEvent>("bookingContentionEvents")
      .list()
      .sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt));
    return events.map((event) => ({
      event,
      application: db.table<Application>("applications").get(event.applicationId)!,
    }));
  },

  /** Officer resolution action — marks a duplicate-payment/booking exception as resolved. */
  async resolve(id: string, resolvedBy: string, notes?: string): Promise<BookingContentionEvent> {
    await delay(LATENCY.write);
    return db.table<BookingContentionEvent>("bookingContentionEvents").update(id, {
      resolution: { status: "resolved", notes, resolvedBy, resolvedAt: new Date().toISOString() },
    });
  },
};

/** F07-006 — Booking Confirmation & Receipts: preview/release/reissue of the confirmation artefact and its issue history. */
export const confirmationGateway = {
  async getForBooking(bookingId: string): Promise<BookingConfirmationDocument | undefined> {
    await delay(LATENCY.read);
    return db
      .table<BookingConfirmationDocument>("bookingConfirmations")
      .list()
      .find((doc) => doc.bookingId === bookingId);
  },

  /** First release of the confirmation — the immutable original issue (F07-006 business rule). */
  async release(bookingId: string, issuedBy: string): Promise<BookingConfirmationDocument> {
    await delay(LATENCY.write);
    const doc = db
      .table<BookingConfirmationDocument>("bookingConfirmations")
      .list()
      .find((d) => d.bookingId === bookingId);
    if (!doc) throw new Error(`No confirmation artefact for booking ${bookingId}`);
    return db.table<BookingConfirmationDocument>("bookingConfirmations").update(doc.id, {
      status: "released",
      history: [...doc.history, { id: newIssueId(), type: "original", issuedAt: new Date().toISOString(), issuedBy }],
    });
  },

  /** Reissue a marked copy — appends to history and retains the original reference; reason is required (F07-006 validation). */
  async reissue(bookingId: string, issuedBy: string, reason: string): Promise<BookingConfirmationDocument> {
    await delay(LATENCY.write);
    const doc = db
      .table<BookingConfirmationDocument>("bookingConfirmations")
      .list()
      .find((d) => d.bookingId === bookingId);
    if (!doc) throw new Error(`No confirmation artefact for booking ${bookingId}`);
    return db.table<BookingConfirmationDocument>("bookingConfirmations").update(doc.id, {
      history: [...doc.history, { id: newIssueId(), type: "reissue", issuedAt: new Date().toISOString(), issuedBy, reason }],
    });
  },
};
