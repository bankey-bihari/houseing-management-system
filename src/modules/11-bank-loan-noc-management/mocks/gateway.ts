import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { NocDocument, NocIssuance, NocRequest, NocScrutinyChecklistItem } from "@/domain/types";
import {
  NOC_LETTER_TEMPLATE_VERSION,
  NOC_SCRUTINY_CHECKLIST_TEMPLATE,
  REQUIRED_NOC_DOCUMENT_TYPES,
  SEED_NOC_REQUESTS,
} from "./fixtures";

db.table<NocRequest>("nocRequests").seed(SEED_NOC_REQUESTS);

function newNocId(): string {
  return `NOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newHistoryId(): string {
  return `NOCH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/** Current valid issued copy — highest `version`, per F11-004's "identifies the current valid issued copy". */
function currentIssuance(request: NocRequest): NocIssuance | undefined {
  return request.issuances?.reduce((latest, i) => (!latest || i.version > latest.version ? i : latest), undefined as NocIssuance | undefined);
}

export const nocRequestsGateway = {
  /** NOC Case Register (F11-001 screen 2) — every case, newest activity first, regardless of citizen. */
  async list(): Promise<NocRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<NocRequest>("nocRequests")
      .list()
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async listByCitizen(citizenId: string): Promise<NocRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<NocRequest>("nocRequests")
      .list()
      .filter((r) => r.citizenId === citizenId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /** Surfaces prior cases against the same booking — the form reads this to warn about the duplicate-active-request business rule before Submit is even clicked. */
  async listByBooking(bookingId: string): Promise<NocRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<NocRequest>("nocRequests")
      .list()
      .filter((r) => r.bookingId === bookingId);
  },

  async get(id: string): Promise<NocRequest | undefined> {
    await delay(LATENCY.read);
    return db.table<NocRequest>("nocRequests").get(id);
  },

  /**
   * "Save as Draft" / initial capture. Once `id` is set (the form's own
   * local state after the first save), later calls update that same row
   * instead of inserting a fresh one on every click.
   */
  async saveDraft(input: {
    id?: string;
    bookingId: string;
    citizenId: string;
    channel: "online" | "officer-assisted";
    bankName: string;
    loanRef?: string;
    documentTypesWithFiles: string[];
    enteredBy?: string;
    remarks?: string;
  }): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const now = new Date().toISOString();
    const documents: NocDocument[] = REQUIRED_NOC_DOCUMENT_TYPES.map((d) => ({
      ...d,
      status: input.documentTypesWithFiles.includes(d.type) ? "uploaded" : "pending",
    }));

    const existing = input.id ? table.get(input.id) : undefined;
    if (existing) {
      return table.update(existing.id, {
        bankName: input.bankName,
        loanRef: input.loanRef,
        documents,
        remarks: input.remarks,
        updatedAt: now,
      });
    }

    return table.insert({
      id: newNocId(),
      bookingId: input.bookingId,
      citizenId: input.citizenId,
      channel: input.channel,
      status: "draft",
      bankName: input.bankName,
      loanRef: input.loanRef,
      documents,
      scrutinyChecklist: NOC_SCRUTINY_CHECKLIST_TEMPLATE.map((item) => ({ ...item, checked: false })),
      history: [{ id: newHistoryId(), action: "Draft created", actor: input.enteredBy ?? "Citizen", at: now }],
      enteredBy: input.enteredBy,
      remarks: input.remarks,
      createdAt: now,
      updatedAt: now,
    });
  },

  /**
   * Submit action — enforces "a duplicate active request for the same bank
   * and property is prevented" (F11-001 Business Rules), then routes the
   * case straight from "draft" to "scrutiny-pending" in one step. F11-002's
   * scrutiny worklist isn't built yet, so — the same shortcut F07-001 takes
   * with its verification queue — this skips stranding the case on a
   * "submitted" status nothing yet reads.
   */
  async submit(id: string, actor: string): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);

    const duplicate = table
      .list()
      .find(
        (r) =>
          r.id !== id &&
          r.bookingId === request.bookingId &&
          r.bankName.trim().toLowerCase() === request.bankName.trim().toLowerCase() &&
          !["withdrawn", "rejected"].includes(r.status),
      );
    if (duplicate) {
      throw new Error(`An active NOC request (${duplicate.id}) already exists for this bank against this property.`);
    }

    const now = new Date().toISOString();
    return table.update(id, {
      status: "scrutiny-pending",
      history: [
        ...request.history,
        { id: newHistoryId(), action: "Submitted and routed for scrutiny", actor, at: now },
      ],
      updatedAt: now,
    });
  },

  /**
   * F11-002 stage 1 — NOC Desk scrutiny. Always persists the checklist as
   * marked; "route-for-approval" additionally requires every item checked
   * ("Required scrutiny findings" validation) and assigns Level 1 as the
   * first configured approval level. "send-back"/"hold" require remarks
   * ("mandatory remarks for adverse actions" validation) and don't require
   * a complete checklist — scrutiny can flag a deficiency before finishing.
   */
  async scrutinize(
    id: string,
    actor: string,
    input: {
      checklist: NocScrutinyChecklistItem[];
      outcome: "route-for-approval" | "send-back" | "hold";
      remarks?: string;
    },
  ): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "scrutiny-pending") {
      throw new Error("This case is not in Scrutiny Pending status.");
    }
    if (input.outcome === "route-for-approval" && input.checklist.some((item) => !item.checked)) {
      throw new Error("Every scrutiny checklist item must be verified before routing for approval.");
    }
    if (input.outcome !== "route-for-approval" && !input.remarks?.trim()) {
      throw new Error("Remarks are required for this action.");
    }

    const now = new Date().toISOString();
    const action =
      input.outcome === "route-for-approval"
        ? "Scrutiny completed — routed for approval"
        : input.outcome === "send-back"
          ? "Sent back for clarification"
          : "Placed on hold";

    return table.update(id, {
      scrutinyChecklist: input.checklist,
      status: input.outcome === "route-for-approval" ? "under-approval" : input.outcome === "send-back" ? "sent-back" : "on-hold",
      assignedApproverLevel: input.outcome === "route-for-approval" ? 1 : request.assignedApproverLevel,
      updatedAt: now,
      history: [...request.history, { id: newHistoryId(), action, actor, at: now, remarks: input.remarks }],
    });
  },

  /**
   * F11-002 stage 2 — the Approver's decision on a case Under Approval
   * ("Only configured approvers may act at their assigned level" — enforced
   * by the caller matching `assignedApproverLevel` against the acting
   * identity's approver assignment before calling this). "approve" is final
   * in this prototype (no chained multi-level routing — Estimation
   * Assumptions: "the shared approval configuration is consumed", not
   * modeled here); reject/send-back/hold require remarks.
   */
  async decide(
    id: string,
    actor: string,
    outcome: "approve" | "reject" | "send-back" | "hold",
    remarks?: string,
  ): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "under-approval") {
      throw new Error("This case is not awaiting an approval decision.");
    }
    if (outcome !== "approve" && !remarks?.trim()) {
      throw new Error("Remarks are required for this action.");
    }

    const STATUS_BY_OUTCOME: Record<typeof outcome, NocRequest["status"]> = {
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

    const now = new Date().toISOString();
    return table.update(id, {
      status: STATUS_BY_OUTCOME[outcome],
      updatedAt: now,
      history: [
        ...request.history,
        { id: newHistoryId(), action: ACTION_LABEL[outcome], actor, at: now, remarks },
      ],
    });
  },

  /**
   * F11-002 — Delegate (route to a different configured approval level) or
   * Reassign (route to a different named approver, same level) a case
   * that's Under Approval, without deciding it.
   */
  async reassignApprover(
    id: string,
    actor: string,
    input: { kind: "delegate" | "reassign"; level?: number; assignedTo?: string; remarks?: string },
  ): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "under-approval") {
      throw new Error("This case is not awaiting an approval decision.");
    }
    if (input.kind === "delegate" && !input.level) {
      throw new Error("Select a target approval level to delegate to.");
    }
    if (input.kind === "reassign" && !input.assignedTo?.trim()) {
      throw new Error("Enter an assignee to reassign this case to.");
    }

    const now = new Date().toISOString();
    const action =
      input.kind === "delegate"
        ? `Delegated to Level ${input.level}${input.assignedTo?.trim() ? ` — ${input.assignedTo.trim()}` : ""}`
        : `Reassigned to ${input.assignedTo!.trim()}`;

    return table.update(id, {
      assignedApproverLevel: input.kind === "delegate" ? input.level : request.assignedApproverLevel,
      assignedTo: input.assignedTo?.trim() || request.assignedTo,
      updatedAt: now,
      history: [...request.history, { id: newHistoryId(), action, actor, at: now, remarks: input.remarks }],
    });
  },

  /**
   * F11-003 — issue the NOC letter for an approved case. "Issuance is
   * allowed only for an approved, non-withdrawn case" (Business Rule); the
   * numbered copy is version 1 of `issuances` (a later F11-004 reissue
   * appends version 2, 3, ... rather than replacing this one).
   */
  async issue(id: string, actor: string, signatory: string): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "approved") {
      throw new Error("Only an approved case can be issued.");
    }
    if (!signatory.trim()) {
      throw new Error("The issuing signatory's name is required.");
    }

    const now = new Date().toISOString();
    const nocNumber = `NOC-LTR-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const issuance: NocIssuance = {
      id: `NOCISS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      nocNumber,
      version: 1,
      issuedAt: now,
      issuedBy: signatory.trim(),
      templateVersion: NOC_LETTER_TEMPLATE_VERSION,
      downloads: [],
    };

    return table.update(id, {
      status: "issued",
      issuances: [...(request.issuances ?? []), issuance],
      updatedAt: now,
      history: [
        ...request.history,
        { id: newHistoryId(), action: `NOC issued — ${nocNumber}`, actor, remarks: `Signatory: ${signatory.trim()}`, at: now },
      ],
    });
  },

  /**
   * F11-003 — record a download of the current valid issued copy (citizen or
   * authorized officer). "A withdrawn NOC cannot be downloaded as active"
   * (F11-004 Business Rule) is enforced here too, since download is reachable
   * from the same issuance screen regardless of how the case reached its
   * current status.
   */
  async recordDownload(id: string, actor: string): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status === "withdrawn") {
      throw new Error("This NOC has been withdrawn and is no longer available for download.");
    }
    const issuance = currentIssuance(request);
    if (!issuance) throw new Error("No issued NOC copy exists for this case.");

    const now = new Date().toISOString();
    const updatedIssuance: NocIssuance = {
      ...issuance,
      downloads: [...issuance.downloads, { id: `NOCDL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, downloadedAt: now, downloadedBy: actor }],
    };

    return table.update(id, {
      issuances: (request.issuances ?? []).map((i) => (i.id === issuance.id ? updatedIssuance : i)),
      updatedAt: now,
    });
  },

  /**
   * F11-004 — reissue: supersede the current valid copy with a newly
   * numbered one, preserving the prior issuance record. Only eligible from
   * an already-issued case ("Issued → Reissue Requested → Reissued"); a
   * reason is mandatory (Validations: "mandatory reason").
   */
  async reissue(id: string, actor: string, reason: string): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "issued" && request.status !== "reissued") {
      throw new Error("Only an issued NOC can be reissued.");
    }
    if (!reason.trim()) {
      throw new Error("A reason is required to reissue this NOC.");
    }
    const prior = currentIssuance(request);
    if (!prior) throw new Error("No issued NOC copy exists for this case.");

    const now = new Date().toISOString();
    const nocNumber = `NOC-LTR-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const issuance: NocIssuance = {
      id: `NOCISS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      nocNumber,
      version: prior.version + 1,
      issuedAt: now,
      issuedBy: actor,
      templateVersion: NOC_LETTER_TEMPLATE_VERSION,
      downloads: [],
    };

    return table.update(id, {
      status: "reissued",
      issuances: [...(request.issuances ?? []), issuance],
      updatedAt: now,
      history: [
        ...request.history,
        {
          id: newHistoryId(),
          action: `Reissued — ${nocNumber} (supersedes ${prior.nocNumber})`,
          actor,
          remarks: reason.trim(),
          at: now,
        },
      ],
    });
  },

  /**
   * F11-004 — withdraw an issued NOC. "A withdrawn NOC cannot be downloaded
   * as active" (Business Rule) — `recordDownload` checks `status ===
   * "withdrawn"` to enforce this without deleting the issuance history.
   * Reason is mandatory (Validations: "mandatory reason").
   */
  async withdraw(id: string, actor: string, reason: string): Promise<NocRequest> {
    await delay(LATENCY.write);
    const table = db.table<NocRequest>("nocRequests");
    const request = table.get(id);
    if (!request) throw new Error(`NOC request not found: ${id}`);
    if (request.status !== "issued" && request.status !== "reissued") {
      throw new Error("Only an issued NOC can be withdrawn.");
    }
    if (!reason.trim()) {
      throw new Error("A reason is required to withdraw this NOC.");
    }

    const now = new Date().toISOString();
    return table.update(id, {
      status: "withdrawn",
      updatedAt: now,
      history: [...request.history, { id: newHistoryId(), action: "Withdrawn", actor, remarks: reason.trim(), at: now }],
    });
  },
};
