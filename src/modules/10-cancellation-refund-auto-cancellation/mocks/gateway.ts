import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { Booking, CancellationDocument, CancellationRequest, PaymentDue, ReleaseCase, RefundCase, Unit } from "@/domain/types";
import { FALLBACK_REFUND_DEDUCTION_PERCENT } from "@/domain/calculations";
import { registrationGateway } from "@/modules/09-allotment-sale-deed-registration-possession/mocks/gateway";
import { systemParametersGateway } from "@/modules/02-master-data-system-configuration/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { SEED_CANCELLATION_REQUESTS, SEED_RELEASE_CASES, SEED_REFUND_CASES } from "./fixtures";

db.table<CancellationRequest>("cancellationRequests").seed(SEED_CANCELLATION_REQUESTS);
db.table<RefundCase>("refundCases").seed(SEED_REFUND_CASES);
db.table<ReleaseCase>("releaseCases").seed(SEED_RELEASE_CASES);

function newCancellationId(): string {
  return `CAN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newHistoryId(): string {
  return `CANH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newRefundId(): string {
  return `RFD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newRefundHistoryId(): string {
  return `RFDH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newReleaseId(): string {
  return `REL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newReleaseHistoryId(): string {
  return `RELH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * F10-002 — auto-creates the refund case for a just-approved cancellation.
 * `eligiblePaidAmount` sums the booking's recorded `PaymentDue.paidAmount`
 * (Business Rule: "based on recorded paid amounts"); the deduction applies
 * against the unit's `pricing.bookingAmount` (Calculations). The deduction
 * % is read live from Module 02's `refund-deduction-percent` system
 * parameter and snapshotted onto the case at creation time.
 */
async function createRefundCase(request: CancellationRequest): Promise<RefundCase> {
  const eligiblePaidAmount = db
    .table<PaymentDue>("paymentDues")
    .list()
    .filter((due) => due.bookingId === request.bookingId)
    .reduce((sum, due) => sum + due.paidAmount, 0);

  const deductionParam = await systemParametersGateway.get("refund-deduction-percent");
  const deductionPercent = deductionParam?.value ?? FALLBACK_REFUND_DEDUCTION_PERCENT;

  const now = new Date().toISOString();
  return db.table<RefundCase>("refundCases").insert({
    id: newRefundId(),
    cancellationId: request.id,
    bookingId: request.bookingId,
    deductionPercent,
    eligiblePaidAmount,
    approvedAdjustments: 0,
    status: "calculated",
    history: [{ id: newRefundHistoryId(), action: "Refund case created", actor: "System", at: now }],
    createdAt: now,
    updatedAt: now,
  });
}

export interface CancellationRequestRow {
  request: CancellationRequest;
  booking?: Booking;
}

/**
 * F10-001 — Citizen: Cancellation Request. "Cancellation is allowed only
 * before sale deed execution and within configured policy" (Business Rule) —
 * approximated here as: the booking is confirmed, owned by the requesting
 * citizen, has no other non-rejected cancellation request already open
 * against it, and its sale deed hasn't reached a completed registration
 * (Module 09's `RegistrationRecord.status === "completed"` is this
 * prototype's stand-in for "sale deed executed", since there's no separate
 * "deed executed" flag on Booking itself).
 */
export const cancellationsGateway = {
  /** Every confirmed booking the citizen owns that still qualifies for a fresh voluntary cancellation request. */
  async listEligibleBookings(citizenId: string): Promise<Booking[]> {
    await delay(LATENCY.read);
    const owned = db
      .table<Booking>("bookings")
      .list()
      .filter((b) => b.citizenId === citizenId && b.status === "confirmed");
    const openRequestBookingIds = new Set(
      db
        .table<CancellationRequest>("cancellationRequests")
        .list()
        .filter((r) => r.status !== "rejected")
        .map((r) => r.bookingId),
    );

    const eligible: Booking[] = [];
    for (const booking of owned) {
      if (openRequestBookingIds.has(booking.id)) continue;
      const registrationCase = await registrationGateway.getCase(booking.id);
      if (registrationCase?.record?.status === "completed") continue;
      eligible.push(booking);
    }
    return eligible;
  },

  /** Status-tracking section — every cancellation request the citizen has ever filed, newest first, joined with its booking for display. */
  async listByCitizen(citizenId: string): Promise<CancellationRequestRow[]> {
    await delay(LATENCY.read);
    return db
      .table<CancellationRequest>("cancellationRequests")
      .list()
      .filter((r) => r.citizenId === citizenId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((request) => ({ request, booking: db.table<Booking>("bookings").get(request.bookingId) }));
  },

  async get(id: string): Promise<CancellationRequest | undefined> {
    await delay(LATENCY.read);
    return db.table<CancellationRequest>("cancellationRequests").get(id);
  },

  /** Cancellation Approval Worklist (F10-001 screen 2) — every request, newest activity first, regardless of citizen. */
  async list(): Promise<CancellationRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<CancellationRequest>("cancellationRequests")
      .list()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /**
   * F10-001 stage 1 — Housing/Estate Officer review/clarification, on a
   * request in "submitted" or "under-review". "route-for-approval" requires
   * no remarks; "send-back"/"hold" require remarks ("mandatory remarks for
   * reject/send-back/hold" — Validations).
   */
  async review(
    id: string,
    actor: string,
    input: { outcome: "route-for-approval" | "send-back" | "hold"; remarks?: string },
  ): Promise<CancellationRequest> {
    await delay(LATENCY.write);
    const table = db.table<CancellationRequest>("cancellationRequests");
    const request = table.get(id);
    if (!request) throw new Error(`Cancellation request not found: ${id}`);
    if (!["submitted", "under-review"].includes(request.status)) {
      throw new Error("This request is not awaiting officer review.");
    }
    if (input.outcome !== "route-for-approval" && !input.remarks?.trim()) {
      throw new Error("Remarks are required for this action.");
    }

    const STATUS_BY_OUTCOME: Record<typeof input.outcome, CancellationRequest["status"]> = {
      "route-for-approval": "under-approval",
      "send-back": "sent-back",
      hold: "on-hold",
    };
    const ACTION_LABEL: Record<typeof input.outcome, string> = {
      "route-for-approval": "Reviewed and routed for approval",
      "send-back": "Sent back for clarification",
      hold: "Placed on hold",
    };

    const now = new Date().toISOString();
    return table.update(id, {
      status: STATUS_BY_OUTCOME[input.outcome],
      updatedAt: now,
      history: [
        ...request.history,
        { id: newHistoryId(), action: ACTION_LABEL[input.outcome], actor, at: now, remarks: input.remarks },
      ],
    });
  },

  /**
   * F10-001 stage 2 — the Approver's decision on a request "under-approval".
   * "approve" additionally creates the F10-002 refund case ("Cancellation
   * approved → refund case created" — Workflow); reject/send-back/hold
   * require remarks.
   */
  async decide(
    id: string,
    actor: string,
    outcome: "approve" | "reject" | "send-back" | "hold",
    remarks?: string,
  ): Promise<CancellationRequest> {
    await delay(LATENCY.write);
    const table = db.table<CancellationRequest>("cancellationRequests");
    const request = table.get(id);
    if (!request) throw new Error(`Cancellation request not found: ${id}`);
    if (request.status !== "under-approval") {
      throw new Error("This request is not awaiting an approval decision.");
    }
    if (outcome !== "approve" && !remarks?.trim()) {
      throw new Error("Remarks are required for this action.");
    }

    const STATUS_BY_OUTCOME: Record<typeof outcome, CancellationRequest["status"]> = {
      approve: "approved",
      reject: "rejected",
      "send-back": "sent-back",
      hold: "on-hold",
    };
    const ACTION_LABEL: Record<typeof outcome, string> = {
      approve: "Approved — booking cancelled",
      reject: "Rejected",
      "send-back": "Sent back for clarification",
      hold: "Placed on hold",
    };

    if (outcome === "approve") {
      await createRefundCase(request);
    }

    const now = new Date().toISOString();
    return table.update(id, {
      status: STATUS_BY_OUTCOME[outcome],
      updatedAt: now,
      history: [...request.history, { id: newHistoryId(), action: ACTION_LABEL[outcome], actor, at: now, remarks }],
    });
  },

  /**
   * The form's Submit action — re-validates eligibility server-side rather
   * than trusting the form's own booking dropdown having already filtered to
   * eligible bookings (Validations: "citizen ownership, eligible booking
   * state, required reason/documents").
   */
  async create(input: {
    bookingId: string;
    citizenId: string;
    reason: string;
    documents: CancellationDocument[];
  }): Promise<CancellationRequest> {
    await delay(LATENCY.write);
    const booking = db.table<Booking>("bookings").get(input.bookingId);
    if (!booking || booking.citizenId !== input.citizenId) {
      throw new Error("This booking does not belong to the requesting citizen.");
    }
    if (booking.status !== "confirmed") {
      throw new Error("Only a confirmed booking is eligible for cancellation.");
    }
    const existing = db
      .table<CancellationRequest>("cancellationRequests")
      .list()
      .find((r) => r.bookingId === input.bookingId && r.status !== "rejected");
    if (existing) {
      throw new Error(`A cancellation request (${existing.id}) is already open for this booking.`);
    }
    const registrationCase = await registrationGateway.getCase(input.bookingId);
    if (registrationCase?.record?.status === "completed") {
      throw new Error("This booking's sale deed has already been registered — voluntary cancellation is no longer available.");
    }
    if (!input.reason.trim()) {
      throw new Error("A cancellation reason is required.");
    }

    const now = new Date().toISOString();
    return db.table<CancellationRequest>("cancellationRequests").insert({
      id: newCancellationId(),
      bookingId: input.bookingId,
      citizenId: input.citizenId,
      reason: input.reason.trim(),
      documents: input.documents,
      status: "submitted",
      history: [{ id: newHistoryId(), action: "Cancellation request submitted", actor: "Citizen", at: now }],
      createdAt: now,
      updatedAt: now,
    });
  },
};

type RefundOutcome = "start-processing" | "complete" | "hold" | "reject" | "resume";

const REFUND_ALLOWED_OUTCOMES: Record<RefundCase["status"], RefundOutcome[]> = {
  calculated: ["start-processing", "hold", "reject"],
  processing: ["complete", "hold", "reject"],
  "on-hold": ["resume", "reject"],
  completed: [],
  rejected: [],
};

const REFUND_STATUS_BY_OUTCOME: Record<RefundOutcome, RefundCase["status"]> = {
  "start-processing": "processing",
  complete: "completed",
  hold: "on-hold",
  reject: "rejected",
  resume: "processing",
};

const REFUND_ACTION_LABEL: Record<RefundOutcome, string> = {
  "start-processing": "Processing started",
  complete: "Marked completed",
  hold: "Placed on hold",
  reject: "Rejected",
  resume: "Processing resumed",
};

/** F10-002 — Refund Worklist (screen 3) + Refund Calculation & Processing (screen 4). A case's own status is the record of "pending calculation/processing"; "completed"/"rejected" are done and drop off the worklist. */
export const refundCasesGateway = {
  async list(): Promise<RefundCase[]> {
    await delay(LATENCY.read);
    return db
      .table<RefundCase>("refundCases")
      .list()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async get(id: string): Promise<RefundCase | undefined> {
    await delay(LATENCY.read);
    return db.table<RefundCase>("refundCases").get(id);
  },

  /**
   * Accounts' authorised manual adjustment (Validations: "authorised
   * adjustment") — only while a case hasn't reached a terminal status.
   * A non-zero amount requires a reason; zeroing an adjustment back out
   * doesn't (clearing a mistaken entry isn't itself an adverse action).
   */
  async recordAdjustment(
    id: string,
    actor: string,
    input: { amount: number; reason?: string },
  ): Promise<RefundCase> {
    await delay(LATENCY.write);
    const table = db.table<RefundCase>("refundCases");
    const refundCase = table.get(id);
    if (!refundCase) throw new Error(`Refund case not found: ${id}`);
    if (["completed", "rejected"].includes(refundCase.status)) {
      throw new Error("This refund case is closed and can no longer be adjusted.");
    }
    if (input.amount !== 0 && !input.reason?.trim()) {
      throw new Error("A reason is required for a non-zero adjustment.");
    }

    const now = new Date().toISOString();
    return table.update(id, {
      approvedAdjustments: input.amount,
      adjustmentReason: input.reason?.trim() || undefined,
      updatedAt: now,
      history: [
        ...refundCase.history,
        {
          id: newRefundHistoryId(),
          action: `Adjustment recorded: ${input.amount}`,
          actor,
          at: now,
          remarks: input.reason,
        },
      ],
    });
  },

  /**
   * F10-002 screen 4 — the processing state machine: calculated →
   * processing → completed, with hold/reject available from calculated or
   * processing, and resume back to processing from on-hold. "complete"
   * requires a refund reference ("required reference/date for completion" —
   * Validations); hold/reject require remarks.
   */
  async advance(
    id: string,
    actor: string,
    input: { outcome: RefundOutcome; refundRef?: string; remarks?: string },
  ): Promise<RefundCase> {
    await delay(LATENCY.write);
    const table = db.table<RefundCase>("refundCases");
    const refundCase = table.get(id);
    if (!refundCase) throw new Error(`Refund case not found: ${id}`);
    if (!REFUND_ALLOWED_OUTCOMES[refundCase.status].includes(input.outcome)) {
      throw new Error(`This refund case cannot be moved to "${input.outcome}" from its current status.`);
    }
    if (input.outcome === "complete" && !input.refundRef?.trim()) {
      throw new Error("A refund reference is required to mark this case completed.");
    }
    if ((input.outcome === "hold" || input.outcome === "reject") && !input.remarks?.trim()) {
      throw new Error("Remarks are required for this action.");
    }

    const now = new Date().toISOString();
    return table.update(id, {
      status: REFUND_STATUS_BY_OUTCOME[input.outcome],
      refundRef: input.outcome === "complete" ? input.refundRef!.trim() : refundCase.refundRef,
      completedAt: input.outcome === "complete" ? now : refundCase.completedAt,
      updatedAt: now,
      history: [
        ...refundCase.history,
        { id: newRefundHistoryId(), action: REFUND_ACTION_LABEL[input.outcome], actor, at: now, remarks: input.remarks },
      ],
    });
  },
};

export interface ReleaseQueueRow {
  request: CancellationRequest;
  booking?: Booking;
  releaseCase?: ReleaseCase;
}

/** F04-004 statuses a unit can plausibly be in while still "actively booked" against a not-yet-released cancellation — anything outside this set means the handoff is already stale/mismatched (F10-004 Risks). */
const ACTIVE_UNIT_STATUSES: ReadonlyArray<Unit["status"]> = ["booked", "payment-in-progress", "allotted", "registered", "possessed"];

/**
 * F10-004 — validates and performs the cancellation-to-inventory handoff for
 * one approved cancellation: flips the linked Booking to "cancelled" and Unit
 * to "available" (Module 04 handoff), stamps the portal-refresh and
 * notification timestamps (Module 12 handoff), and returns the resulting
 * ReleaseCase. If the linked booking/unit can't be found or the unit is no
 * longer in an active booked state, the Booking/Unit are left untouched and
 * the outcome is recorded as a failed-handoff exception instead of throwing.
 */
async function attemptHandoff(
  bookingId: string,
  actor: string,
): Promise<Omit<ReleaseCase, "id" | "cancellationId" | "createdAt">> {
  const booking = db.table<Booking>("bookings").get(bookingId);
  const unit = booking ? await unitsGateway.get(booking.unitId) : undefined;
  const now = new Date().toISOString();

  if (!booking || !unit || !ACTIVE_UNIT_STATUSES.includes(unit.status)) {
    const reason = !booking
      ? `Linked booking ${bookingId} was not found.`
      : !unit
        ? `Linked unit ${booking.unitId} was not found.`
        : `Unit ${unit.id} is currently "${unit.status}", not an active booked state eligible for release.`;
    return {
      bookingId,
      unitId: booking?.unitId ?? "",
      status: "exception",
      exceptionReason: reason,
      history: [{ id: newReleaseHistoryId(), action: "Failed-handoff exception", actor, at: now, remarks: reason }],
      updatedAt: now,
    };
  }

  db.table<Booking>("bookings").update(booking.id, { status: "cancelled" });
  await unitsGateway.update(unit.id, { status: "available" });

  return {
    bookingId: booking.id,
    unitId: unit.id,
    status: "released",
    exceptionReason: undefined,
    portalRefreshedAt: now,
    citizenNotifiedAt: now,
    internalNotifiedAt: now,
    history: [
      { id: newReleaseHistoryId(), action: "Unit released to available inventory", actor, at: now },
      { id: newReleaseHistoryId(), action: "Portal availability refreshed", actor: "System", at: now },
      { id: newReleaseHistoryId(), action: "Citizen and internal notices dispatched", actor: "System", at: now },
    ],
    updatedAt: now,
  };
}

/** F10-004 screen 7 — Inventory Release Queue: cancellation-to-inventory transitions pending or completed, and failed-handoff exceptions. */
export const releaseCasesGateway = {
  /** Every approved cancellation, joined with its release case if a handoff has already been attempted — no row yet means still "pending". */
  async listQueue(): Promise<ReleaseQueueRow[]> {
    await delay(LATENCY.read);
    const casesByCancellation = new Map(
      db
        .table<ReleaseCase>("releaseCases")
        .list()
        .map((releaseCase) => [releaseCase.cancellationId, releaseCase]),
    );
    return db
      .table<CancellationRequest>("cancellationRequests")
      .list()
      .filter((request) => request.status === "approved")
      .map((request) => ({
        request,
        booking: db.table<Booking>("bookings").get(request.bookingId),
        releaseCase: casesByCancellation.get(request.id),
      }))
      .sort((a, b) => b.request.updatedAt.localeCompare(a.request.updatedAt));
  },

  async get(id: string): Promise<ReleaseCase | undefined> {
    await delay(LATENCY.read);
    return db.table<ReleaseCase>("releaseCases").get(id);
  },

  /**
   * Process the release for an approved cancellation that has no prior
   * release case ("release occurs once per cancelled booking" — Business
   * Rule). Creates the ReleaseCase row regardless of whether the handoff
   * succeeded or hit an exception.
   */
  async release(cancellationId: string, actor: string): Promise<ReleaseCase> {
    await delay(LATENCY.write);
    const request = db.table<CancellationRequest>("cancellationRequests").get(cancellationId);
    if (!request) throw new Error(`Cancellation request not found: ${cancellationId}`);
    if (request.status !== "approved") {
      throw new Error("Only an approved cancellation is eligible for inventory release.");
    }
    const existing = db
      .table<ReleaseCase>("releaseCases")
      .list()
      .find((releaseCase) => releaseCase.cancellationId === cancellationId);
    if (existing) {
      throw new Error(`Inventory release (${existing.id}) has already been attempted for this cancellation.`);
    }

    const outcome = await attemptHandoff(request.bookingId, actor);
    const now = new Date().toISOString();
    return db.table<ReleaseCase>("releaseCases").insert({
      ...outcome,
      id: newReleaseId(),
      cancellationId,
      createdAt: now,
    } as ReleaseCase);
  },

  /** Retry a failed handoff — re-validates and re-attempts the same transition; every attempt is appended to the case's own history. */
  async retry(releaseCaseId: string, actor: string): Promise<ReleaseCase> {
    await delay(LATENCY.write);
    const table = db.table<ReleaseCase>("releaseCases");
    const releaseCase = table.get(releaseCaseId);
    if (!releaseCase) throw new Error(`Release case not found: ${releaseCaseId}`);
    if (releaseCase.status !== "exception") {
      throw new Error("Only a failed handoff can be retried.");
    }

    const outcome = await attemptHandoff(releaseCase.bookingId, actor);
    return table.update(releaseCaseId, { ...outcome, history: [...releaseCase.history, ...outcome.history] });
  },
};
