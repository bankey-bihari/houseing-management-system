import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  AllotmentLetter,
  Application,
  Booking,
  PaymentDue,
  PossessionRecord,
  RegistrationRecord,
  SaleDeed,
} from "@/domain/types";
import {
  SEED_ALLOTMENT_APPLICATIONS,
  SEED_ALLOTMENT_BOOKINGS,
  SEED_ALLOTMENT_LETTERS,
  SEED_ALLOTMENT_PAYMENT_DUES,
  SEED_DEED_ALLOTMENT_LETTERS,
  SEED_DEED_APPLICATIONS,
  SEED_DEED_BOOKINGS,
  SEED_DEED_PAYMENT_DUES,
  SEED_POSSESSION_RECORDS,
  SEED_POSS_ALLOTMENT_LETTERS,
  SEED_POSS_APPLICATIONS,
  SEED_POSS_BOOKINGS,
  SEED_POSS_PAYMENT_DUES,
  SEED_POSS_REGISTRATION_RECORDS,
  SEED_POSS_SALE_DEEDS,
  SEED_REGISTRATION_RECORDS,
  SEED_REG_ALLOTMENT_LETTERS,
  SEED_REG_APPLICATIONS,
  SEED_REG_BOOKINGS,
  SEED_REG_PAYMENT_DUES,
  SEED_REG_SALE_DEEDS,
  SEED_SALE_DEEDS,
} from "./fixtures";

db.table<Application>("applications").seed([
  ...SEED_ALLOTMENT_APPLICATIONS,
  ...SEED_DEED_APPLICATIONS,
  ...SEED_REG_APPLICATIONS,
  ...SEED_POSS_APPLICATIONS,
]);
db.table<Booking>("bookings").seed([
  ...SEED_ALLOTMENT_BOOKINGS,
  ...SEED_DEED_BOOKINGS,
  ...SEED_REG_BOOKINGS,
  ...SEED_POSS_BOOKINGS,
]);
db.table<PaymentDue>("paymentDues").seed([
  ...SEED_ALLOTMENT_PAYMENT_DUES,
  ...SEED_DEED_PAYMENT_DUES,
  ...SEED_REG_PAYMENT_DUES,
  ...SEED_POSS_PAYMENT_DUES,
]);
db.table<AllotmentLetter>("allotmentLetters").seed([
  ...SEED_ALLOTMENT_LETTERS,
  ...SEED_DEED_ALLOTMENT_LETTERS,
  ...SEED_REG_ALLOTMENT_LETTERS,
  ...SEED_POSS_ALLOTMENT_LETTERS,
]);
db.table<SaleDeed>("saleDeeds").seed([...SEED_SALE_DEEDS, ...SEED_REG_SALE_DEEDS, ...SEED_POSS_SALE_DEEDS]);
db.table<RegistrationRecord>("registrationRecords").seed([...SEED_REGISTRATION_RECORDS, ...SEED_POSS_REGISTRATION_RECORDS]);
db.table<PossessionRecord>("possessionRecords").seed(SEED_POSSESSION_RECORDS);

function newLetterId(): string {
  return `ALT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export interface AllotmentWorklistRow {
  booking: Booking;
  application?: Application;
  due: PaymentDue;
}

export interface AllotmentBookingRecord {
  booking: Booking;
  application?: Application;
  due?: PaymentDue;
}

/**
 * F09-001 — Allotment-Eligible Worklist. "Eligible booking state" (Validations)
 * means confirmed, its booking-amount due fully settled, and no allotment
 * letter generated yet — once a letter exists the booking belongs on the
 * Preview & Issue screen's history, not this worklist.
 */
export const allotmentGateway = {
  /** Every eligible booking, oldest confirmed booking first (FIFO worklist ordering). */
  async listEligible(): Promise<AllotmentWorklistRow[]> {
    await delay(LATENCY.read);
    const lettered = new Set(db.table<AllotmentLetter>("allotmentLetters").list().map((letter) => letter.bookingId));
    const dues = db.table<PaymentDue>("paymentDues").list();

    return db
      .table<Booking>("bookings")
      .list()
      .filter((booking) => booking.status === "confirmed" && !lettered.has(booking.id))
      .flatMap((booking) => {
        const due = dues.find((d) => d.bookingId === booking.id && d.head === "booking-amount");
        if (!due || due.status !== "settled") return [];
        return [{ booking, due, application: db.table<Application>("applications").get(booking.applicationId) }];
      })
      .sort((a, b) => a.booking.bookingDate.localeCompare(b.booking.bookingDate));
  },

  /** Letter Preview & Issue screen (F09-001) — one booking joined with its application and booking-amount due. */
  async getBooking(bookingId: string): Promise<AllotmentBookingRecord | undefined> {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking) return undefined;
    return {
      booking,
      application: db.table<Application>("applications").get(booking.applicationId),
      due: db
        .table<PaymentDue>("paymentDues")
        .list()
        .find((d) => d.bookingId === booking.id && d.head === "booking-amount"),
    };
  },

  /** Full issue/reissue history for one booking, version 1 (original) first. */
  async getHistory(bookingId: string): Promise<AllotmentLetter[]> {
    await delay(LATENCY.read);
    return db
      .table<AllotmentLetter>("allotmentLetters")
      .list()
      .filter((letter) => letter.bookingId === bookingId)
      .sort((a, b) => a.version - b.version);
  },

  /**
   * Generate-and-release action — the User Journey's "generates the allotment
   * letter ... releases it for citizen download" is modeled as one step since
   * this prototype has no separate approval-routing screen upstream of the
   * worklist; every booking reaching here is treated as already approved.
   */
  async issue(bookingId: string, issuedBy: string): Promise<AllotmentLetter> {
    await delay(LATENCY.write);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking || booking.status !== "confirmed") {
      throw new Error("Only a confirmed booking is eligible for an allotment letter.");
    }
    const due = db
      .table<PaymentDue>("paymentDues")
      .list()
      .find((d) => d.bookingId === bookingId && d.head === "booking-amount");
    if (!due || due.status !== "settled") {
      throw new Error("The booking amount must be fully settled before the allotment letter is issued.");
    }
    const existing = db.table<AllotmentLetter>("allotmentLetters").list().filter((l) => l.bookingId === bookingId);
    if (existing.length > 0) {
      throw new Error("An allotment letter has already been issued for this booking — use Reissue.");
    }
    return db.table<AllotmentLetter>("allotmentLetters").insert({
      id: newLetterId(),
      bookingId,
      version: 1,
      status: "issued",
      issuedAt: new Date().toISOString(),
      issuedBy,
    });
  },

  /** Reissue — "reissue preserves original traceability" (Business Rule): appends a new version rather than replacing the original. Reason is required (F09-001 Validations). */
  async reissue(bookingId: string, issuedBy: string, reason: string): Promise<AllotmentLetter> {
    await delay(LATENCY.write);
    if (!reason.trim()) throw new Error("A reissue reason is required.");
    const existing = db.table<AllotmentLetter>("allotmentLetters").list().filter((l) => l.bookingId === bookingId);
    if (existing.length === 0) {
      throw new Error("No allotment letter exists yet for this booking — issue the original first.");
    }
    const nextVersion = Math.max(...existing.map((l) => l.version)) + 1;
    return db.table<AllotmentLetter>("allotmentLetters").insert({
      id: newLetterId(),
      bookingId,
      version: nextVersion,
      status: "reissued",
      issuedAt: new Date().toISOString(),
      issuedBy,
      reissueReason: reason.trim(),
    });
  },
};

export interface SaleDeedWorklistRow {
  booking: Booking;
  application?: Application;
  due?: PaymentDue;
  letter: AllotmentLetter;
}

/**
 * F09-002 — Sale Deed Worklist. "Deed-eligible allotments pending draft
 * generation": a confirmed booking whose allotment letter has been issued
 * (F09-001 complete) and that has no SaleDeed row yet — once a draft exists
 * the booking belongs on the Draft Sale Deed Editor, not this worklist.
 */
export const saleDeedGateway = {
  /** Every deed-eligible booking, oldest allotment letter first (FIFO worklist ordering). */
  async listEligible(): Promise<SaleDeedWorklistRow[]> {
    await delay(LATENCY.read);
    const deeded = new Set(db.table<SaleDeed>("saleDeeds").list().map((deed) => deed.bookingId));
    const dues = db.table<PaymentDue>("paymentDues").list();
    const latestLetterByBooking = new Map<string, AllotmentLetter>();
    for (const letter of db.table<AllotmentLetter>("allotmentLetters").list()) {
      const current = latestLetterByBooking.get(letter.bookingId);
      if (!current || letter.version > current.version) latestLetterByBooking.set(letter.bookingId, letter);
    }

    return db
      .table<Booking>("bookings")
      .list()
      .filter((booking) => booking.status === "confirmed" && !deeded.has(booking.id))
      .flatMap((booking) => {
        const letter = latestLetterByBooking.get(booking.id);
        if (!letter) return [];
        return [
          {
            booking,
            letter,
            due: dues.find((d) => d.bookingId === booking.id && d.head === "booking-amount"),
            application: db.table<Application>("applications").get(booking.applicationId),
          },
        ];
      })
      .sort((a, b) => a.letter.issuedAt.localeCompare(b.letter.issuedAt));
  },

  /** Draft Sale Deed Editor (F09-002) — one booking's deed-generation case: booking, application, its allotment letter, and its current (latest-version) SaleDeed if generation has already started. */
  async getCase(bookingId: string): Promise<
    | { booking: Booking; application?: Application; due?: PaymentDue; letter?: AllotmentLetter; deed?: SaleDeed }
    | undefined
  > {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking) return undefined;
    const letters = db
      .table<AllotmentLetter>("allotmentLetters")
      .list()
      .filter((l) => l.bookingId === bookingId)
      .sort((a, b) => b.version - a.version);
    const deeds = db
      .table<SaleDeed>("saleDeeds")
      .list()
      .filter((d) => d.bookingId === bookingId)
      .sort((a, b) => b.version - a.version);
    return {
      booking,
      application: db.table<Application>("applications").get(booking.applicationId),
      due: db
        .table<PaymentDue>("paymentDues")
        .list()
        .find((d) => d.bookingId === bookingId && d.head === "booking-amount"),
      letter: letters[0],
      deed: deeds[0],
    };
  },

  /**
   * Generate the first draft version from the template merge — "Draft deed
   * can be generated only after full payment" and requires the allotment
   * letter to already be issued (Business Rule / F09-001 dependency).
   */
  async generate(bookingId: string, measurements: Record<string, number>): Promise<SaleDeed> {
    await delay(LATENCY.write);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking || booking.status !== "confirmed") {
      throw new Error("Only a confirmed booking is eligible for a draft sale deed.");
    }
    const due = db
      .table<PaymentDue>("paymentDues")
      .list()
      .find((d) => d.bookingId === bookingId && d.head === "booking-amount");
    if (!due || due.status !== "settled") {
      throw new Error("The booking amount must be fully settled before a draft deed is generated.");
    }
    const letter = db
      .table<AllotmentLetter>("allotmentLetters")
      .list()
      .filter((l) => l.bookingId === bookingId)
      .sort((a, b) => b.version - a.version)[0];
    if (!letter) {
      throw new Error("An allotment letter must be issued before a draft sale deed can be generated.");
    }
    if (db.table<SaleDeed>("saleDeeds").list().some((d) => d.bookingId === bookingId)) {
      throw new Error("A draft sale deed already exists for this booking.");
    }
    return db.table<SaleDeed>("saleDeeds").insert({
      id: `DEED-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      bookingId,
      allotmentId: letter.id,
      version: 1,
      measurements,
      status: "draft",
      approvalHistory: [],
    });
  },

  /** Revise the current draft in place — editing only applies "draft" state (Business Rule: revision never overwrites approved/superseded history). */
  async saveDraft(deedId: string, measurements: Record<string, number>): Promise<SaleDeed> {
    await delay(LATENCY.write);
    const deed = db.table<SaleDeed>("saleDeeds").get(deedId);
    if (!deed) throw new Error("Draft sale deed not found.");
    if (deed.status !== "draft") {
      throw new Error("Only a draft-status version can be revised here.");
    }
    return db.table<SaleDeed>("saleDeeds").update(deedId, { measurements });
  },
};

function newRegistrationId(): string {
  return `REG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * Mandatory particulars for registration-completed status (Business Rule:
 * "requires configured mandatory particulars and registered deed upload").
 * Hardcoded here as this prototype has no particulars-configuration screen
 * (Module 02), matching the REMINDER_STAGES precedent in domain/calculations.ts.
 */
const MANDATORY_PARTICULARS: { key: keyof RegistrationRecord; label: string }[] = [
  { key: "registrationNumber", label: "Registration number" },
  { key: "registrationDate", label: "Registration date" },
  { key: "documentNumber", label: "Document number" },
  { key: "bookNumber", label: "Book number" },
  { key: "sroName", label: "SRO" },
  { key: "stampDuty", label: "Stamp duty" },
  { key: "registrationCharges", label: "Registration charges" },
];

export interface RegistrationWorklistRow {
  booking: Booking;
  application?: Application;
  due?: PaymentDue;
  letter?: AllotmentLetter;
  deed: SaleDeed;
}

/**
 * F09-003 — Registration Worklist. "Registration-pending" (Functional
 * Capabilities) means the booking's latest-version SaleDeed is `approved`
 * (released for offline registration, per F09-002's approval-history
 * comment) and no RegistrationRecord exists for it yet — once a record is
 * created the case belongs on the particulars/upload screen's history, not
 * this worklist.
 */
export const registrationGateway = {
  /** Every registration-pending case, oldest deed-approval first (FIFO worklist ordering, per F09-001/F09-002 convention). */
  async listEligible(): Promise<RegistrationWorklistRow[]> {
    await delay(LATENCY.read);
    const registered = new Set(db.table<RegistrationRecord>("registrationRecords").list().map((r) => r.deedId));
    const dues = db.table<PaymentDue>("paymentDues").list();
    const lettersByBooking = new Map<string, AllotmentLetter>();
    for (const letter of db.table<AllotmentLetter>("allotmentLetters").list()) {
      const current = lettersByBooking.get(letter.bookingId);
      if (!current || letter.version > current.version) lettersByBooking.set(letter.bookingId, letter);
    }
    const latestDeedByBooking = new Map<string, SaleDeed>();
    for (const deed of db.table<SaleDeed>("saleDeeds").list()) {
      const current = latestDeedByBooking.get(deed.bookingId);
      if (!current || deed.version > current.version) latestDeedByBooking.set(deed.bookingId, deed);
    }

    return db
      .table<Booking>("bookings")
      .list()
      .flatMap((booking) => {
        const deed = latestDeedByBooking.get(booking.id);
        if (!deed || deed.status !== "approved" || registered.has(deed.id)) return [];
        return [
          {
            booking,
            deed,
            letter: lettersByBooking.get(booking.id),
            due: dues.find((d) => d.bookingId === booking.id && d.head === "booking-amount"),
            application: db.table<Application>("applications").get(booking.applicationId),
          },
        ];
      })
      .sort((a, b) => {
        const aAt = a.deed.approvalHistory.find((e) => e.action === "approved")?.at ?? "";
        const bAt = b.deed.approvalHistory.find((e) => e.action === "approved")?.at ?? "";
        return aAt.localeCompare(bAt);
      });
  },

  /** Offline Registration Entry (F09-003) — one booking's registration case: booking, application, its latest deed, and its current RegistrationRecord if particulars capture has already started. */
  async getCase(
    bookingId: string,
  ): Promise<
    | { booking: Booking; application?: Application; due?: PaymentDue; deed?: SaleDeed; record?: RegistrationRecord }
    | undefined
  > {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking) return undefined;
    const deed = db
      .table<SaleDeed>("saleDeeds")
      .list()
      .filter((d) => d.bookingId === bookingId)
      .sort((a, b) => b.version - a.version)[0];
    const record = db
      .table<RegistrationRecord>("registrationRecords")
      .list()
      .find((r) => r.bookingId === bookingId);
    return {
      booking,
      deed,
      record,
      application: db.table<Application>("applications").get(booking.applicationId),
      due: db
        .table<PaymentDue>("paymentDues")
        .list()
        .find((d) => d.bookingId === bookingId && d.head === "booking-amount"),
    };
  },

  /**
   * Save whatever particulars/upload the officer has entered so far — a
   * partial save is expected mid-journey (Functional Capabilities: "details
   * capture, registered-deed upload ... and correction history"). Creates
   * the record on first save, updates it in place thereafter; status stays
   * "pending" until `complete` is called explicitly.
   */
  async saveParticulars(
    bookingId: string,
    deedId: string,
    fields: Partial<
      Pick<
        RegistrationRecord,
        | "registrationNumber"
        | "registrationDate"
        | "documentNumber"
        | "bookNumber"
        | "sroName"
        | "stampDuty"
        | "registrationCharges"
        | "registeredDeedUrl"
        | "remarks"
      >
    >,
  ): Promise<RegistrationRecord> {
    await delay(LATENCY.write);
    const deed = db.table<SaleDeed>("saleDeeds").get(deedId);
    if (!deed || deed.status !== "approved") {
      throw new Error("Only a booking with an approved sale deed is eligible for registration entry.");
    }
    const existing = db
      .table<RegistrationRecord>("registrationRecords")
      .list()
      .find((r) => r.bookingId === bookingId);
    if (existing) {
      if (existing.status === "completed") {
        throw new Error("Registration is already completed for this booking.");
      }
      return db.table<RegistrationRecord>("registrationRecords").update(existing.id, fields);
    }
    return db.table<RegistrationRecord>("registrationRecords").insert({
      id: newRegistrationId(),
      bookingId,
      deedId,
      status: "pending",
      ...fields,
    });
  },

  /**
   * Mark registration completed — "requires configured mandatory particulars
   * and registered deed upload" (Business Rule). Throws listing whichever
   * mandatory items are still missing rather than completing partially.
   */
  async complete(recordId: string): Promise<RegistrationRecord> {
    await delay(LATENCY.write);
    const record = db.table<RegistrationRecord>("registrationRecords").get(recordId);
    if (!record) throw new Error("Registration record not found.");
    const missing = MANDATORY_PARTICULARS.filter(({ key }) => {
      const value = record[key];
      return value === undefined || value === null || value === "";
    }).map((item) => item.label);
    if (!record.registeredDeedUrl) missing.push("Registered deed scan");
    if (missing.length > 0) {
      throw new Error(`Cannot mark registration completed — missing: ${missing.join(", ")}.`);
    }
    return db
      .table<RegistrationRecord>("registrationRecords")
      .update(recordId, { status: "completed", completedAt: new Date().toISOString() });
  },
};

function newPossessionId(): string {
  return `POSS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * Manual readiness-checklist items (Functional Capabilities: "readiness
 * checklist"). Hardcoded here as this prototype has no BDA checklist-config
 * screen — same precedent as MANDATORY_PARTICULARS above and REMINDER_STAGES
 * in domain/calculations.ts.
 */
export const READINESS_CHECKLIST_ITEMS: { id: string; label: string }[] = [
  { id: "site-inspection", label: "Site inspection completed" },
  { id: "no-pending-dues", label: "No pending dues or deficiency notices" },
  { id: "utilities-verified", label: "Utility connections verified" },
  { id: "no-structural-defects", label: "No structural defects reported" },
];

/** Whichever readiness conditions (Business Rule: full-payment, registration, registered-deed, and readiness checks) are still unmet, empty if all clear. */
function missingReadiness(due: PaymentDue | undefined, registration: RegistrationRecord, checklist: Record<string, boolean>): string[] {
  const missing: string[] = [];
  if (due?.status !== "settled") missing.push("Full payment settled");
  if (registration.status !== "completed") missing.push("Registration completed");
  if (!registration.registeredDeedUrl) missing.push("Registered deed on file");
  for (const item of READINESS_CHECKLIST_ITEMS) {
    if (!checklist[item.id]) missing.push(item.label);
  }
  return missing;
}

export interface PossessionWorklistRow {
  booking: Booking;
  application?: Application;
  due?: PaymentDue;
  registration: RegistrationRecord;
}

/**
 * F09-004 — Possession Worklist. "Possession-pending" (Functional
 * Capabilities) means the booking's RegistrationRecord is `completed` and
 * no PossessionRecord exists for it yet — once a possession record is
 * created the case belongs on the handover history, not this worklist.
 */
export const possessionGateway = {
  /** Every possession-pending case, oldest registration-completion first (FIFO worklist ordering, per the F09-001/002/003 convention). */
  async listEligible(): Promise<PossessionWorklistRow[]> {
    await delay(LATENCY.read);
    const possessed = new Set(db.table<PossessionRecord>("possessionRecords").list().map((p) => p.registrationRecordId));
    const dues = db.table<PaymentDue>("paymentDues").list();

    return db
      .table<RegistrationRecord>("registrationRecords")
      .list()
      .filter((registration) => registration.status === "completed" && !possessed.has(registration.id))
      .flatMap((registration) => {
        const booking = db.table<Booking>("bookings").get(registration.bookingId);
        if (!booking) return [];
        return [
          {
            booking,
            registration,
            due: dues.find((d) => d.bookingId === booking.id && d.head === "booking-amount"),
            application: db.table<Application>("applications").get(booking.applicationId),
          },
        ];
      })
      .sort((a, b) => (a.registration.completedAt ?? "").localeCompare(b.registration.completedAt ?? ""));
  },

  /** Possession Handover screen (F09-004) — one booking's possession case: booking, application, its completed RegistrationRecord, and its current PossessionRecord if the case has already been opened. */
  async getCase(
    bookingId: string,
  ): Promise<
    | { booking: Booking; application?: Application; due?: PaymentDue; registration?: RegistrationRecord; record?: PossessionRecord }
    | undefined
  > {
    await delay(LATENCY.read);
    const booking = db.table<Booking>("bookings").get(bookingId);
    if (!booking) return undefined;
    const registration = db
      .table<RegistrationRecord>("registrationRecords")
      .list()
      .find((r) => r.bookingId === bookingId);
    const record = db
      .table<PossessionRecord>("possessionRecords")
      .list()
      .find((p) => p.bookingId === bookingId);
    return {
      booking,
      registration,
      record,
      application: db.table<Application>("applications").get(booking.applicationId),
      due: db
        .table<PaymentDue>("paymentDues")
        .list()
        .find((d) => d.bookingId === bookingId && d.head === "booking-amount"),
    };
  },

  /** Persist the manual readiness checklist as the officer works through it — creates the case's PossessionRecord on first save. */
  async saveReadiness(bookingId: string, registrationRecordId: string, checklist: Record<string, boolean>): Promise<PossessionRecord> {
    await delay(LATENCY.write);
    const existing = db
      .table<PossessionRecord>("possessionRecords")
      .list()
      .find((p) => p.bookingId === bookingId);
    if (existing) {
      if (existing.status === "completed") throw new Error("Possession is already completed for this booking.");
      return db.table<PossessionRecord>("possessionRecords").update(existing.id, { readinessChecklist: checklist });
    }
    return db.table<PossessionRecord>("possessionRecords").insert({
      id: newPossessionId(),
      bookingId,
      registrationRecordId,
      status: "pending",
      readinessChecklist: checklist,
    });
  },

  /**
   * Generate the possession letter — "Possession cannot be issued until
   * configured full-payment, registration, registered-deed, and readiness
   * conditions are met" (Business Rule). Throws listing whichever conditions
   * are still unmet rather than issuing partially.
   */
  async issueLetter(recordId: string): Promise<PossessionRecord> {
    await delay(LATENCY.write);
    const record = db.table<PossessionRecord>("possessionRecords").get(recordId);
    if (!record) throw new Error("Possession record not found.");
    if (record.possessionLetterNumber) throw new Error("A possession letter has already been issued for this case.");
    const registration = db.table<RegistrationRecord>("registrationRecords").get(record.registrationRecordId);
    if (!registration) throw new Error("Registration record not found.");
    const due = db
      .table<PaymentDue>("paymentDues")
      .list()
      .find((d) => d.bookingId === record.bookingId && d.head === "booking-amount");
    const missing = missingReadiness(due, registration, record.readinessChecklist ?? {});
    if (missing.length > 0) {
      throw new Error(`Cannot issue possession letter — outstanding: ${missing.join(", ")}.`);
    }
    return db.table<PossessionRecord>("possessionRecords").update(recordId, {
      possessionLetterNumber: `PL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      possessionLetterIssuedAt: new Date().toISOString(),
    });
  },

  /** Save the handover date/acknowledgement/remarks as the officer records them — partial saves allowed, same as the readiness checklist. */
  async saveHandover(
    recordId: string,
    fields: Partial<Pick<PossessionRecord, "possessionDate" | "acknowledgementUrl" | "remarks">>,
  ): Promise<PossessionRecord> {
    await delay(LATENCY.write);
    const record = db.table<PossessionRecord>("possessionRecords").get(recordId);
    if (!record) throw new Error("Possession record not found.");
    if (!record.possessionLetterNumber) throw new Error("Issue the possession letter before recording handover.");
    if (record.status === "completed") throw new Error("Possession is already completed for this booking.");
    return db.table<PossessionRecord>("possessionRecords").update(recordId, fields);
  },

  /** Confirm completion — requires the letter issued plus a handover date and acknowledgement on file (Validations: "required possession date, acknowledgement/document where configured"). */
  async complete(recordId: string): Promise<PossessionRecord> {
    await delay(LATENCY.write);
    const record = db.table<PossessionRecord>("possessionRecords").get(recordId);
    if (!record) throw new Error("Possession record not found.");
    const missing: string[] = [];
    if (!record.possessionLetterNumber) missing.push("Possession letter issued");
    if (!record.possessionDate) missing.push("Handover date");
    if (!record.acknowledgementUrl) missing.push("Signed acknowledgement");
    if (missing.length > 0) {
      throw new Error(`Cannot mark possession completed — missing: ${missing.join(", ")}.`);
    }
    return db
      .table<PossessionRecord>("possessionRecords")
      .update(recordId, { status: "completed", completedAt: new Date().toISOString() });
  },
};
