/** Fixtures — F10-001 citizen cancellation request capture, F10-002 refund cases, and F10-004 release cases. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { CancellationRequest, ReleaseCase, RefundCase } from "@/domain/types";
import { SEED_SYSTEM_PARAMETERS } from "@/modules/02-master-data-system-configuration/mocks/fixtures";

// Snapshot of Module 02's seeded deduction-% parameter at this fixture's
// "calculation time" — a real `decide()` call reads it live via
// systemParametersGateway; this static fixture can only read the same
// module's static seed value directly.
const SEED_REFUND_DEDUCTION_PERCENT = SEED_SYSTEM_PARAMETERS.find((p) => p.id === "refund-deduction-percent")!.value;

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

const DEMO_CITIZEN_ID = "CIT-3001";

/**
 * Seeded against the demo citizen's two confirmed bookings from Module 07's
 * fixtures (BKG-DEMO002, BKG-DEMO003) so the status-tracking section has
 * something to show on first load. CAN-DEMO002's "rejected" outcome doesn't
 * block a fresh request on the same booking (only a non-rejected request
 * does, per the gateway's duplicate-request rule), so BKG-DEMO002 still shows
 * up as eligible for a live walkthrough of the submission form.
 */
export const SEED_CANCELLATION_REQUESTS: CancellationRequest[] = [
  {
    id: "CAN-DEMO001",
    bookingId: "BKG-DEMO003",
    citizenId: DEMO_CITIZEN_ID,
    reason: "Relocating to a different city for work and no longer need this unit.",
    documents: [{ id: "CANDOC-DEMO001-1", name: "relocation-order.pdf", size: 214_000 }],
    status: "under-approval",
    history: [
      { id: "CANH-DEMO001-1", action: "Cancellation request submitted", actor: "Citizen", at: daysAgo(10) },
      { id: "CANH-DEMO001-2", action: "Reviewed and routed for approval", actor: "Housing/Estate Officer", at: daysAgo(8) },
    ],
    createdAt: daysAgo(10),
    updatedAt: daysAgo(8),
  },
  {
    id: "CAN-DEMO002",
    bookingId: "BKG-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    reason: "Financial constraints — unable to continue with the balance payment schedule.",
    documents: [],
    status: "rejected",
    history: [
      { id: "CANH-DEMO002-1", action: "Cancellation request submitted", actor: "Citizen", at: daysAgo(45) },
      {
        id: "CANH-DEMO002-2",
        action: "Rejected — outside configured policy window",
        actor: "Approver",
        remarks:
          "Booking amount due date has already been extended twice; policy does not permit a further voluntary cancellation without Accounts sign-off.",
        at: daysAgo(40),
      },
    ],
    createdAt: daysAgo(45),
    updatedAt: daysAgo(40),
  },
  {
    id: "CAN-DEMO003",
    // BKG-DEMO002 already carries CAN-DEMO002, but that one's "rejected" —
    // the gateway's duplicate-open-request rule only blocks non-rejected
    // requests, so a second, approved request against the same booking is
    // consistent with that rule.
    bookingId: "BKG-DEMO002",
    citizenId: DEMO_CITIZEN_ID,
    reason: "Change in family circumstances — no longer proceeding with this unit.",
    documents: [],
    status: "approved",
    history: [
      { id: "CANH-DEMO003-1", action: "Cancellation request submitted", actor: "Citizen", at: daysAgo(15) },
      { id: "CANH-DEMO003-2", action: "Reviewed and routed for approval", actor: "Housing/Estate Officer", at: daysAgo(13) },
      { id: "CANH-DEMO003-3", action: "Approved — booking cancelled", actor: "Approver", at: daysAgo(11) },
    ],
    createdAt: daysAgo(15),
    updatedAt: daysAgo(11),
  },
];

/** F10-002 — seeded against CAN-DEMO003's approval, as if `decide()` had already created it (paidAmount for BKG-DEMO002 is 180,000 per Module 07/08 fixtures). */
export const SEED_REFUND_CASES: RefundCase[] = [
  {
    id: "RFD-DEMO001",
    cancellationId: "CAN-DEMO003",
    bookingId: "BKG-DEMO002",
    deductionPercent: SEED_REFUND_DEDUCTION_PERCENT,
    eligiblePaidAmount: 180_000,
    approvedAdjustments: 0,
    status: "calculated",
    history: [{ id: "RFDH-DEMO001-1", action: "Refund case created", actor: "System", at: daysAgo(11) }],
    createdAt: daysAgo(11),
    updatedAt: daysAgo(11),
  },
];

/**
 * F10-004 — no release has been attempted yet against CAN-DEMO003 (or any
 * other cancellation), so the Inventory Release Queue starts with it showing
 * as "pending" — derived live from the approved cancellation, not stored
 * here — ready for a live walkthrough of the release/handoff action.
 */
export const SEED_RELEASE_CASES: ReleaseCase[] = [];
