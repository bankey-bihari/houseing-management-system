/**
 * Derived-field convention — docs/08-DATA-MODEL-OVERVIEW.md §4.
 * Every "Calculations" section in the feature specs is a pure function of
 * stored fields, never a stored field itself. Both mock gateways and any
 * future real gateway import from here, so a rule can't drift between them.
 */
import type { Unit, Booking, PaymentDue, Post, Citizen, SaleDeed, RegistrationRecord, NocRequest, ParkingSlot } from "./types";

export function totalCost(pricing: Unit["pricing"]): number {
  return (
    pricing.basePrice +
    pricing.gst +
    pricing.registrationCharge +
    pricing.maintenanceCharge +
    pricing.otherCharges
  );
}

export function pricePerSqft(unit: Pick<Unit, "pricing" | "areas">): number {
  return Math.round(unit.pricing.basePrice / unit.areas.carpet);
}

export function parkingSlotsTotal(slots: ParkingSlot[]): number {
  return slots.reduce((sum, slot) => sum + slot.price, 0);
}

export function balanceDueDate(booking: Booking): Date {
  const date = new Date(booking.bookingDate);
  date.setDate(date.getDate() + booking.balanceDuePeriodDays);
  return date;
}

export function outstandingBalance(due: PaymentDue): number {
  return due.totalPayable - due.paidAmount;
}

/** F08-004 — days from `now` to a due date; positive = still ahead, negative = overdue by that many days. Calendar-day precision (midnight to midnight), not elapsed hours. */
export function daysUntilDue(dueDate: string, now: Date = new Date()): number {
  const due = new Date(dueDate);
  const msPerDay = 86_400_000;
  const dueMidnight = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  const nowMidnight = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((dueMidnight - nowMidnight) / msPerDay);
}

/** F08-004 — configured reminder windows (BDA-configured per Module 02 in the real system; hardcoded here as this prototype has no reminder-schedule config screen). Ordered furthest-out to most-overdue. */
export interface ReminderStage {
  id: string;
  label: string;
  /** Days before the due date the stage's window opens; negative = days after (overdue). */
  daysBeforeDue: number;
}

export const REMINDER_STAGES: ReminderStage[] = [
  { id: "T-7", label: "7 days before due", daysBeforeDue: 7 },
  { id: "T-1", label: "1 day before due", daysBeforeDue: 1 },
  { id: "T+1", label: "1 day overdue", daysBeforeDue: -1 },
  { id: "T+7", label: "7 days overdue", daysBeforeDue: -7 },
  { id: "T+15", label: "15 days overdue", daysBeforeDue: -15 },
];

/**
 * The most advanced reminder stage whose window has been reached as of `now`
 * — "reminder-stage eligibility" (F08-004 Calculations). `REMINDER_STAGES`
 * is ordered least- to most-urgent with strictly decreasing thresholds, so
 * whether a stage's window is open is monotonic across the list: once a
 * stage fails to qualify, every later (more urgent) one does too. Returns
 * undefined when even the earliest window (7 days before due) hasn't opened.
 */
export function currentReminderStage(dueDate: string, now: Date = new Date()): ReminderStage | undefined {
  const days = daysUntilDue(dueDate, now);
  let reached: ReminderStage | undefined;
  for (const stage of REMINDER_STAGES) {
    if (days <= stage.daysBeforeDue) reached = stage;
  }
  return reached;
}

/**
 * F01-003 — would assigning `candidateManagerId` as the manager of `postId`
 * close a cycle in the manager chain? Walks up from the candidate; reaching
 * `postId` again (or a manager loop that predates this change) means yes.
 * Shared by the Post form (to filter the Manager Post picker) and the mock
 * gateway (to reject a cyclic save even if a caller bypasses the picker).
 */
export function wouldCreateManagerCycle(posts: Post[], postId: string, candidateManagerId: string): boolean {
  const visited = new Set<string>();
  let current: string | undefined = candidateManagerId;
  while (current) {
    if (current === postId) return true;
    if (visited.has(current)) return true;
    visited.add(current);
    current = posts.find((p) => p.id === current)?.managerPostId;
  }
  return false;
}

/**
 * F01-003 — which Posts sit on an existing manager-chain cycle? Unlike
 * `wouldCreateManagerCycle` (a hypothetical pre-save check), this scans
 * already-stored data — for the Org Hierarchy View to flag a cycle that
 * shouldn't exist per the F01-003 business rule but could still land via
 * a bypassed save path.
 */
export function detectManagerCycles(posts: Post[]): Set<string> {
  const postsById = new Map(posts.map((post) => [post.id, post]));
  const cyclic = new Set<string>();

  for (const post of posts) {
    const path: string[] = [];
    const seen = new Set<string>();
    let current: string | undefined = post.id;
    while (current) {
      if (seen.has(current)) {
        const cycleStart = path.indexOf(current);
        for (const id of path.slice(cycleStart)) cyclic.add(id);
        break;
      }
      seen.add(current);
      path.push(current);
      current = postsById.get(current)?.managerPostId;
    }
  }

  return cyclic;
}

/**
 * F06-002 — Profile-completeness indicator: percentage of the BDA-required
 * application fields (F07-001's Applicant Details prefill set) already
 * captured on the citizen's profile.
 */
export function citizenProfileCompleteness(citizen: Citizen): number {
  const fields = [
    citizen.name,
    citizen.mobile,
    citizen.email,
    citizen.guardianName,
    citizen.dob,
    citizen.gender,
    citizen.aadhaar,
    citizen.pan,
    citizen.address?.line1,
    citizen.address?.city,
    citizen.address?.state,
    citizen.address?.pincode,
  ];
  const filled = fields.filter((f) => Boolean(f)).length;
  return Math.round((filled / fields.length) * 100);
}

/**
 * F09-003 — "registration-pending ageing is calculated from approved draft
 * date" (Calculations). Days elapsed since the deed's `approved` approval
 * event; 0 if the deed has no recorded approval yet.
 */
export function registrationAgeingDays(deed: SaleDeed, now: Date = new Date()): number {
  const approvedAt = deed.approvalHistory.find((event) => event.action === "approved")?.at;
  if (!approvedAt) return 0;
  const msPerDay = 86_400_000;
  return Math.floor((now.getTime() - new Date(approvedAt).getTime()) / msPerDay);
}

/**
 * F09-004 — "days from registration completion to possession and
 * pending-handover ageing" (Calculations). Days elapsed since the
 * RegistrationRecord's `completedAt`; 0 if it hasn't been recorded.
 */
export function possessionAgeingDays(record: RegistrationRecord, now: Date = new Date()): number {
  if (!record.completedAt) return 0;
  const msPerDay = 86_400_000;
  return Math.floor((now.getTime() - new Date(record.completedAt).getTime()) / msPerDay);
}

/**
 * F11-002 — "Approval-pendency counts only" (Calculations) / Search
 * Requirements' "pending age". Days elapsed since the case's `updatedAt`,
 * which is exactly when it entered its current status (set by every status
 * transition in the NOC gateway) — so this is the case's age in its
 * present Scrutiny Pending / Under Approval state, not its age overall.
 */
export function nocPendingAgeDays(request: NocRequest, now: Date = new Date()): number {
  const msPerDay = 86_400_000;
  return Math.floor((now.getTime() - new Date(request.updatedAt).getTime()) / msPerDay);
}

export function eligibleRefund(
  bookingAmount: number,
  eligiblePaidAmount: number,
  deductionPercent: number,
  approvedAdjustments: number,
): number {
  const deduction = bookingAmount * deductionPercent;
  return eligiblePaidAmount - deduction - approvedAdjustments;
}

/** F10-002 Business Rules: "Default deduction is 10% of booking amount." Last-resort fallback only if Module 02's `refund-deduction-percent` system parameter can't be read — the parameter itself (F02-003) is the actual configured source. */
export const FALLBACK_REFUND_DEDUCTION_PERCENT = 0.1;

/** F02-003 Functional Capabilities: "90-day balance period." Last-resort fallback only if Module 02's `balance-due-period-days` system parameter can't be read when a new Booking is created (F07-004) — the parameter itself is the actual configured source. */
export const FALLBACK_BALANCE_DUE_PERIOD_DAYS = 90;

/** F10-001/F10-002 — days since a CancellationRequest/RefundCase entered its current status, for worklist ageing/pendency columns. Mirrors {@link nocPendingAgeDays}. */
export function pendingAgeDays(updatedAt: string, now: Date = new Date()): number {
  const msPerDay = 86_400_000;
  return Math.floor((now.getTime() - new Date(updatedAt).getTime()) / msPerDay);
}
