import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  ParkingSlot,
  Unit,
  UnitChangeRequest,
  UnitDocument,
  UnitDocumentType,
  UnitStatus,
  UnitStatusOverrideEntry,
} from "@/domain/types";
import { PARKING_SLOTS, UNITS, UNIT_CHANGE_REQUESTS } from "./fixtures";

db.table<Unit>("units").seed(UNITS);
db.table<UnitChangeRequest>("unitChangeRequests").seed(UNIT_CHANGE_REQUESTS);
db.table<ParkingSlot>("parkingSlots").seed(PARKING_SLOTS);

function newUnitId(): string {
  return `UNIT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newDocumentId(): string {
  return `UDOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newOverrideId(): string {
  return `USO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * F04-004 — permitted manual (officer-initiated) transitions per current
 * status. Mirrors the spec's Workflow ("draft → approval/availability →
 * booking/payment/allotment/registration/possession or
 * cancellation/refund") plus the cancellation branch back to "available";
 * "possessed"/"refunded" are terminal. Automatic transitions Module
 * 07/10 already perform in code (booking+payment → "booked", cancellation
 * release → "available") stay reachable here too, since "direct overrides
 * are controlled" (Business Rule) — not "impossible" — and an officer may
 * need to correct a case those handoffs never ran for.
 */
export const UNIT_MANUAL_TRANSITIONS: Record<UnitStatus, UnitStatus[]> = {
  draft: ["available"],
  available: ["booked", "draft"],
  booked: ["payment-in-progress", "available", "cancelled"],
  "payment-in-progress": ["allotted", "available", "cancelled"],
  allotted: ["registered", "cancelled"],
  registered: ["possessed"],
  possessed: [],
  cancelled: ["available", "refunded"],
  refunded: [],
};

function getUnitOrThrow(id: string): Unit {
  const unit = db.table<Unit>("units").get(id);
  if (!unit) throw new Error(`Unit not found: ${id}`);
  return unit;
}

/** Highest version per `lineageId` is the current copy — never stored, always derived. */
function currentVersionsOf(documents: UnitDocument[]): UnitDocument[] {
  const byLineage = new Map<string, UnitDocument>();
  for (const doc of documents) {
    const existing = byLineage.get(doc.lineageId);
    if (!existing || doc.version > existing.version) byLineage.set(doc.lineageId, doc);
  }
  return [...byLineage.values()];
}

export const unitsGateway = {
  async list(): Promise<Unit[]> {
    await delay(LATENCY.read);
    return db.table<Unit>("units").list();
  },
  async listByProject(projectId: string): Promise<Unit[]> {
    await delay(LATENCY.read);
    return db.table<Unit>("units").list().filter((u) => u.projectId === projectId);
  },
  async get(id: string): Promise<Unit | undefined> {
    await delay(LATENCY.read);
    return db.table<Unit>("units").get(id);
  },
  /** F04-001 — new units always start with no documents (F04-003 owns those) and no override history. */
  async create(input: Omit<Unit, "id" | "documents" | "statusOverrides">): Promise<Unit> {
    await delay(LATENCY.write);
    return db.table<Unit>("units").insert({ id: newUnitId(), ...input, documents: [], statusOverrides: [] });
  },
  async update(id: string, patch: Partial<Unit>): Promise<Unit> {
    await delay(LATENCY.write);
    return db.table<Unit>("units").update(id, patch);
  },

  /**
   * F04-004 — the screen's "authorised manual action" (Inputs). Validates
   * the target is a permitted manual transition from the unit's current
   * status ("valid transition only" — Validations) and requires a reason
   * ("reason required for authorised override"), then appends an immutable
   * `UnitStatusOverrideEntry` alongside flipping `status`.
   */
  async transitionStatus(id: string, to: UnitStatus, actor: string, remarks: string): Promise<Unit> {
    await delay(LATENCY.write);
    const unit = getUnitOrThrow(id);
    if (!UNIT_MANUAL_TRANSITIONS[unit.status].includes(to)) {
      throw new Error(`Cannot manually move a unit from "${unit.status}" to "${to}".`);
    }
    if (!remarks.trim()) {
      throw new Error("A reason is required for a manual status override.");
    }
    const entry: UnitStatusOverrideEntry = {
      id: newOverrideId(),
      from: unit.status,
      to,
      actor,
      at: new Date().toISOString(),
      remarks: remarks.trim(),
    };
    return db.table<Unit>("units").update(id, { status: to, statusOverrides: [...unit.statusOverrides, entry] });
  },
  /** F04-002 — pricing-only patch; merges into the existing `pricing` object rather than replacing it. */
  async updatePricing(id: string, pricing: Partial<Unit["pricing"]>): Promise<Unit> {
    await delay(LATENCY.write);
    const existing = db.table<Unit>("units").get(id);
    if (!existing) throw new Error(`Unit ${id} not found`);
    return db.table<Unit>("units").update(id, { pricing: { ...existing.pricing, ...pricing } });
  },

  /** F04-003 — a new document/media item, starting life as version 1 of a new lineage. */
  async uploadDocument(
    unitId: string,
    actor: string,
    input: { documentType: UnitDocumentType; title: string; description?: string; fileName: string; fileSize: number },
  ): Promise<Unit> {
    await delay(LATENCY.write);
    const table = db.table<Unit>("units");
    const unit = getUnitOrThrow(unitId);
    const id = newDocumentId();
    const doc: UnitDocument = {
      id,
      lineageId: id,
      unitId,
      documentType: input.documentType,
      title: input.title.trim(),
      description: input.description?.trim() || undefined,
      fileName: input.fileName,
      fileSize: input.fileSize,
      version: 1,
      uploadedBy: actor,
      uploadedAt: new Date().toISOString(),
      downloads: [],
    };
    return table.update(unitId, { documents: [...unit.documents, doc] });
  },

  /** F04-003 — replaces the current copy of an existing document with a new version; the prior copy is kept, now superseded. Requires a reason. */
  async replaceDocument(
    unitId: string,
    lineageId: string,
    actor: string,
    input: { fileName: string; fileSize: number; reason: string },
  ): Promise<Unit> {
    await delay(LATENCY.write);
    const table = db.table<Unit>("units");
    const unit = getUnitOrThrow(unitId);
    const current = currentVersionsOf(unit.documents).find((d) => d.lineageId === lineageId);
    if (!current) throw new Error("Document not found.");
    if (!input.reason.trim()) throw new Error("A replacement reason is required.");
    const next: UnitDocument = {
      ...current,
      id: newDocumentId(),
      version: current.version + 1,
      fileName: input.fileName,
      fileSize: input.fileSize,
      replacementReason: input.reason.trim(),
      uploadedBy: actor,
      uploadedAt: new Date().toISOString(),
      downloads: [],
    };
    return table.update(unitId, { documents: [...unit.documents, next] });
  },

  /** F04-003 — reclassify/re-describe the current copy of a document in place; not a new version, since the file itself is unchanged. */
  async reclassifyDocument(
    unitId: string,
    lineageId: string,
    patch: { documentType?: UnitDocumentType; title?: string; description?: string },
  ): Promise<Unit> {
    await delay(LATENCY.write);
    const table = db.table<Unit>("units");
    const unit = getUnitOrThrow(unitId);
    const current = currentVersionsOf(unit.documents).find((d) => d.lineageId === lineageId);
    if (!current) throw new Error("Document not found.");
    return table.update(unitId, {
      documents: unit.documents.map((d) =>
        d.id === current.id
          ? { ...d, ...patch, title: patch.title?.trim() || d.title, description: patch.description?.trim() || d.description }
          : d,
      ),
    });
  },

  /** F04-003 — removes a document and all of its prior versions from the unit record. Engineering Officer only. */
  async removeDocument(unitId: string, lineageId: string): Promise<Unit> {
    await delay(LATENCY.write);
    const table = db.table<Unit>("units");
    const unit = getUnitOrThrow(unitId);
    return table.update(unitId, { documents: unit.documents.filter((d) => d.lineageId !== lineageId) });
  },

  /** F04-003 — audits a download of one specific version (Security: "upload/download audit"). */
  async recordDocumentDownload(unitId: string, documentId: string, actor: string): Promise<Unit> {
    await delay(LATENCY.write);
    const table = db.table<Unit>("units");
    const unit = getUnitOrThrow(unitId);
    const at = new Date().toISOString();
    return table.update(unitId, {
      documents: unit.documents.map((d) =>
        d.id === documentId
          ? { ...d, downloads: [...d.downloads, { id: `UDOCDL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, downloadedAt: at, downloadedBy: actor }] }
          : d,
      ),
    });
  },
};

function newChangeRequestId(): string {
  return `UCR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function getChangeRequestOrThrow(id: string): UnitChangeRequest {
  const request = db.table<UnitChangeRequest>("unitChangeRequests").get(id);
  if (!request) throw new Error(`Change request not found: ${id}`);
  return request;
}

/** F04-005 — propose a change (creates `pending` requests) plus the Change Approval Worklist's (screen 9) configured review, decision, and controlled release onto the live `Unit`. */
export const changeRequestsGateway = {
  async list(): Promise<UnitChangeRequest[]> {
    await delay(LATENCY.read);
    return db.table<UnitChangeRequest>("unitChangeRequests").list();
  },
  async listByUnit(unitId: string): Promise<UnitChangeRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<UnitChangeRequest>("unitChangeRequests")
      .list()
      .filter((r) => r.unitId === unitId)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },
  async propose(input: {
    unitId: string;
    requestedBy: string;
    reason: string;
    before: Partial<Unit>;
    after: Partial<Unit>;
    supportingDocuments: UnitChangeRequest["supportingDocuments"];
  }): Promise<UnitChangeRequest> {
    await delay(LATENCY.write);
    const now = new Date().toISOString();
    const id = newChangeRequestId();
    return db.table<UnitChangeRequest>("unitChangeRequests").insert({
      id,
      unitId: input.unitId,
      requestedBy: input.requestedBy,
      requestedAt: now,
      reason: input.reason,
      before: input.before,
      after: input.after,
      supportingDocuments: input.supportingDocuments,
      status: "pending",
      history: [{ id: `${id}-1`, action: "Submitted", actor: input.requestedBy, at: now }],
    });
  },

  /**
   * F04-005 / F02-004 — the configured Approver's decision on a request
   * Pending approval. "approve" moves the request to "approved" without
   * touching the `Unit` (release is a separate, explicit step below);
   * reject/send-back/hold require remarks, mirroring
   * `projectsGateway.decide`.
   */
  async decide(
    id: string,
    actor: string,
    outcome: "approve" | "reject" | "send-back" | "hold",
    remarks?: string,
  ): Promise<UnitChangeRequest> {
    await delay(LATENCY.write);
    const table = db.table<UnitChangeRequest>("unitChangeRequests");
    const request = getChangeRequestOrThrow(id);
    if (request.status !== "pending") throw new Error("This change request is not awaiting an approval decision.");
    if (outcome !== "approve" && !remarks?.trim()) throw new Error("Remarks are required for this action.");

    const STATUS_BY_OUTCOME: Record<typeof outcome, UnitChangeRequest["status"]> = {
      approve: "approved",
      reject: "rejected",
      "send-back": "sent-back",
      hold: "on-hold",
    };
    const ACTION_LABEL: Record<typeof outcome, string> = {
      approve: "Approved",
      reject: "Rejected",
      "send-back": "Sent back for clarification",
      hold: "Placed on hold",
    };

    const at = new Date().toISOString();
    return table.update(id, {
      status: STATUS_BY_OUTCOME[outcome],
      history: [
        ...request.history,
        { id: `${id}-${request.history.length + 1}`, action: ACTION_LABEL[outcome], actor, at, remarks: remarks?.trim() || undefined },
      ],
    });
  },

  /**
   * F04-005 — controlled release: only valid from "approved", applies the
   * request's `after` partial verbatim onto the live `Unit`
   * (`unitsGateway.update`) and moves the request on to "released". Kept as
   * a separate call from `decide("approve", ...)` so approving and
   * releasing are two distinct, deliberate actions.
   */
  async release(id: string, actor: string, remarks?: string): Promise<UnitChangeRequest> {
    await delay(LATENCY.write);
    const table = db.table<UnitChangeRequest>("unitChangeRequests");
    const request = getChangeRequestOrThrow(id);
    if (request.status !== "approved") throw new Error("Only an approved change request can be released.");

    await unitsGateway.update(request.unitId, request.after);

    const at = new Date().toISOString();
    return table.update(id, {
      status: "released",
      history: [...request.history, { id: `${id}-${request.history.length + 1}`, action: "Released", actor, at, remarks: remarks?.trim() || undefined }],
    });
  },

  /**
   * F02-004 — Delegate (route to a different configured approval level) or
   * Reassign (route to a different named approver, same level) a request
   * that's Pending, without deciding it. Mirrors
   * `projectsGateway.reassignApprover`.
   */
  async reassignApprover(
    id: string,
    actor: string,
    input: { kind: "delegate" | "reassign"; level?: number; assignedTo?: string; remarks?: string },
  ): Promise<UnitChangeRequest> {
    await delay(LATENCY.write);
    const table = db.table<UnitChangeRequest>("unitChangeRequests");
    const request = getChangeRequestOrThrow(id);
    if (request.status !== "pending") throw new Error("This change request is not awaiting an approval decision.");
    if (input.kind === "delegate" && !input.level) throw new Error("Select a target approval level to delegate to.");
    if (input.kind === "reassign" && !input.assignedTo?.trim()) throw new Error("Enter an assignee to reassign this request to.");

    const at = new Date().toISOString();
    const action =
      input.kind === "delegate"
        ? `Delegated to Level ${input.level}${input.assignedTo?.trim() ? ` — ${input.assignedTo.trim()}` : ""}`
        : `Reassigned to ${input.assignedTo!.trim()}`;

    return table.update(id, {
      assignedApproverLevel: input.kind === "delegate" ? input.level : request.assignedApproverLevel,
      assignedTo: input.assignedTo?.trim() || request.assignedTo,
      history: [...request.history, { id: `${id}-${request.history.length + 1}`, action, actor, at, remarks: input.remarks?.trim() || undefined }],
    });
  },
};

export const parkingGateway = {
  /** F07-002's Select Property picker — the pool for a unit's tower (or the project-wide pool when `tower` is undefined, i.e. villas). */
  async getParkingSlotsByGroup(projectId: string, tower?: string): Promise<ParkingSlot[]> {
    await delay(LATENCY.read);
    return db
      .table<ParkingSlot>("parkingSlots")
      .list()
      .filter((s) => s.projectId === projectId && s.tower === tower);
  },
  /** Resolves a stored `Application.parkingSlotIds`/`Booking.parkingSlotIds` array back to full records. */
  async getParkingSlotsByIds(ids: string[]): Promise<ParkingSlot[]> {
    await delay(LATENCY.read);
    if (ids.length === 0) return [];
    const table = db.table<ParkingSlot>("parkingSlots");
    return ids.map((id) => table.get(id)).filter((slot): slot is ParkingSlot => !!slot);
  },
};
