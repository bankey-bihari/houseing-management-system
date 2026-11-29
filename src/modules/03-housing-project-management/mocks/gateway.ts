import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { Project, ProjectDocument, ProjectDocumentType } from "@/domain/types";
import { PROJECTS } from "./fixtures";

db.table<Project>("projects").seed(PROJECTS);

function newPublishHistoryId(): string {
  return `PPH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newDocumentId(): string {
  return `PDOC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function getProjectOrThrow(id: string): Project {
  const project = db.table<Project>("projects").get(id);
  if (!project) throw new Error(`Project not found: ${id}`);
  return project;
}

/** Highest version per `lineageId` is the current copy — never stored, always derived. */
function currentVersionsOf(documents: ProjectDocument[]): ProjectDocument[] {
  const byLineage = new Map<string, ProjectDocument>();
  for (const doc of documents) {
    const existing = byLineage.get(doc.lineageId);
    if (!existing || doc.version > existing.version) byLineage.set(doc.lineageId, doc);
  }
  return [...byLineage.values()];
}

function newApprovalHistoryId(): string {
  return `PRH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newProjectId(): string {
  return `PRJ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export const projectsGateway = {
  async list(): Promise<Project[]> {
    await delay(LATENCY.read);
    return db.table<Project>("projects").list();
  },
  /** Citizen-visibility flag (F03-003) — Module 06's InventoryBrowse/PortalExplore read only this. */
  async listPublished(): Promise<Project[]> {
    await delay(LATENCY.read);
    return db.table<Project>("projects").list().filter((p) => p.status === "published");
  },
  async get(id: string): Promise<Project | undefined> {
    await delay(LATENCY.read);
    return db.table<Project>("projects").get(id);
  },

  /** F03-001 — new projects always start life as a draft with an empty workflow trail and no documents (F03-002 owns those). */
  async create(
    input: Omit<Project, "id" | "documents" | "status" | "history" | "publishHistory" | "assignedApproverLevel" | "assignedTo">,
  ): Promise<Project> {
    await delay(LATENCY.write);
    return db.table<Project>("projects").insert({
      id: newProjectId(),
      ...input,
      documents: [],
      status: "draft",
      history: [],
      publishHistory: [],
    });
  },
  /** F03-001 — identity/location/counts/amenities/dates only; workflow state moves through submit/decide/publish above. */
  async update(
    id: string,
    patch: Partial<Pick<Project, "name" | "type" | "location" | "layout" | "unitCounts" | "amenities" | "bookingWindow" | "completionDate">>,
  ): Promise<Project> {
    await delay(LATENCY.write);
    return db.table<Project>("projects").update(id, patch);
  },

  /** F03-003 — Engineering Officer submits a draft project, routing it to Level 1 approval. */
  async submit(id: string, actor: string): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = table.get(id);
    if (!project) throw new Error(`Project not found: ${id}`);
    if (project.status !== "draft") throw new Error("Only a draft project can be submitted for approval.");
    const at = new Date().toISOString();
    return table.update(id, {
      status: "pending-approval",
      assignedApproverLevel: 1,
      history: [...project.history, { id: newApprovalHistoryId(), action: "Submitted for approval", actor, at }],
    });
  },

  /**
   * F03-003 — the configured Approver's decision on a project Pending
   * Approval. "approve" moves the project to "approved" (a prerequisite
   * ProjectPublishControl.publish() checks, not publication itself);
   * reject/send-back return it to the officer as "draft"; hold keeps it
   * "pending-approval" with the reason on record. Reject/send-back/hold
   * require remarks, mirroring Module 11's NOC decide().
   */
  async decide(
    id: string,
    actor: string,
    outcome: "approve" | "reject" | "send-back" | "hold",
    remarks?: string,
  ): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = table.get(id);
    if (!project) throw new Error(`Project not found: ${id}`);
    if (project.status !== "pending-approval") throw new Error("This project is not awaiting an approval decision.");
    if (outcome !== "approve" && !remarks?.trim()) throw new Error("Remarks are required for this action.");

    const STATUS_BY_OUTCOME: Record<typeof outcome, Project["status"]> = {
      approve: "approved",
      reject: "draft",
      "send-back": "draft",
      hold: "pending-approval",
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
      history: [...project.history, { id: newApprovalHistoryId(), action: ACTION_LABEL[outcome], actor, at, remarks: remarks?.trim() || undefined }],
    });
  },

  /**
   * F03-003 — Delegate (route to a different configured approval level) or
   * Reassign (route to a different named approver, same level) a project
   * that's Pending Approval, without deciding it. Mirrors Module 11's
   * `nocRequestsGateway.reassignApprover`.
   */
  async reassignApprover(
    id: string,
    actor: string,
    input: { kind: "delegate" | "reassign"; level?: number; assignedTo?: string; remarks?: string },
  ): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = table.get(id);
    if (!project) throw new Error(`Project not found: ${id}`);
    if (project.status !== "pending-approval") throw new Error("This project is not awaiting an approval decision.");
    if (input.kind === "delegate" && !input.level) throw new Error("Select a target approval level to delegate to.");
    if (input.kind === "reassign" && !input.assignedTo?.trim()) throw new Error("Enter an assignee to reassign this project to.");

    const at = new Date().toISOString();
    const action =
      input.kind === "delegate"
        ? `Delegated to Level ${input.level}${input.assignedTo?.trim() ? ` — ${input.assignedTo.trim()}` : ""}`
        : `Reassigned to ${input.assignedTo!.trim()}`;

    return table.update(id, {
      assignedApproverLevel: input.kind === "delegate" ? input.level : project.assignedApproverLevel,
      assignedTo: input.assignedTo?.trim() || project.assignedTo,
      history: [...project.history, { id: newApprovalHistoryId(), action, actor, at, remarks: input.remarks?.trim() || undefined }],
    });
  },

  /** F03-003 — makes the project citizen-visible via `listPublished()`. Requires a completed approval. */
  async publish(id: string, actor: string, remarks?: string): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = table.get(id);
    if (!project) throw new Error(`Project not found: ${id}`);
    if (project.status !== "approved") throw new Error("Only an approved project can be published.");
    const at = new Date().toISOString();
    return table.update(id, {
      status: "published",
      publishHistory: [...project.publishHistory, { id: newPublishHistoryId(), action: "Published", actor, at, remarks: remarks?.trim() || undefined }],
    });
  },
  /** F03-003 — removes citizen visibility; unit inventory itself is unaffected. */
  async unpublish(id: string, actor: string, remarks?: string): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = table.get(id);
    if (!project) throw new Error(`Project not found: ${id}`);
    if (project.status !== "published") throw new Error("Only a published project can be unpublished.");
    const at = new Date().toISOString();
    return table.update(id, {
      status: "archived",
      publishHistory: [...project.publishHistory, { id: newPublishHistoryId(), action: "Unpublished", actor, at, remarks: remarks?.trim() || undefined }],
    });
  },

  /** F03-002 — a new document/media item, starting life as version 1 of a new lineage. */
  async uploadDocument(
    projectId: string,
    actor: string,
    input: { documentType: ProjectDocumentType; title: string; description?: string; fileName: string; fileSize: number },
  ): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = getProjectOrThrow(projectId);
    const id = newDocumentId();
    const doc: ProjectDocument = {
      id,
      lineageId: id,
      projectId,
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
    return table.update(projectId, { documents: [...project.documents, doc] });
  },

  /** F03-002 — replaces the current copy of an existing document with a new version; the prior copy is kept, now superseded. Requires a reason. */
  async replaceDocument(
    projectId: string,
    lineageId: string,
    actor: string,
    input: { fileName: string; fileSize: number; reason: string },
  ): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = getProjectOrThrow(projectId);
    const current = currentVersionsOf(project.documents).find((d) => d.lineageId === lineageId);
    if (!current) throw new Error("Document not found.");
    if (!input.reason.trim()) throw new Error("A replacement reason is required.");
    const next: ProjectDocument = {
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
    return table.update(projectId, { documents: [...project.documents, next] });
  },

  /** F03-002 — reclassify/re-describe the current copy of a document in place; not a new version, since the file itself is unchanged. */
  async reclassifyDocument(
    projectId: string,
    lineageId: string,
    patch: { documentType?: ProjectDocumentType; title?: string; description?: string },
  ): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = getProjectOrThrow(projectId);
    const current = currentVersionsOf(project.documents).find((d) => d.lineageId === lineageId);
    if (!current) throw new Error("Document not found.");
    return table.update(projectId, {
      documents: project.documents.map((d) =>
        d.id === current.id
          ? { ...d, ...patch, title: patch.title?.trim() || d.title, description: patch.description?.trim() || d.description }
          : d,
      ),
    });
  },

  /** F03-002 — removes a document and all of its prior versions from the project record. Engineering Officer only. */
  async removeDocument(projectId: string, lineageId: string): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = getProjectOrThrow(projectId);
    return table.update(projectId, { documents: project.documents.filter((d) => d.lineageId !== lineageId) });
  },

  /** F03-002 — audits a download of one specific version (Security: "audit uploads/downloads"). */
  async recordDocumentDownload(projectId: string, documentId: string, actor: string): Promise<Project> {
    await delay(LATENCY.write);
    const table = db.table<Project>("projects");
    const project = getProjectOrThrow(projectId);
    const at = new Date().toISOString();
    return table.update(projectId, {
      documents: project.documents.map((d) =>
        d.id === documentId ? { ...d, downloads: [...d.downloads, { id: `PDOCDL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, downloadedAt: at, downloadedBy: actor }] } : d,
      ),
    });
  },
};
