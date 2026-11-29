import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { ExportRecord, ExportDownloadEvent } from "@/domain/types";
import { SEED_EXPORT_RECORDS } from "./fixtures";

db.table<ExportRecord>("exportRecords").seed(SEED_EXPORT_RECORDS);

function newExportId(): string {
  return `EXP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export interface ExportRequestInput {
  requestedBy: string;
  requestedByLabel: string;
  sourceView: string;
  sourceLabel: string;
  format: "pdf" | "excel";
  filtersApplied: Record<string, unknown>;
}

/**
 * F14-008 — PDF & Excel Export Framework. Reusable from any authorized
 * dashboard/report screen: callers only need a source label/view, the
 * active filter context, and the requester identity — the async
 * generation/audit mechanics live here once. Business Rule: "exports
 * contain only the requester's permitted data" is the caller's
 * responsibility (pass only the requester's own authorized filter context);
 * this gateway's own ownership isolation is enforced by `listByRequester`.
 */
export const exportsGateway = {
  /** Full audit history — Auditor-scoped view only (F14-008 Security: "auditable access"). */
  async list(): Promise<ExportRecord[]> {
    await delay(LATENCY.read);
    return db
      .table<ExportRecord>("exportRecords")
      .list()
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },

  /** Own export history only — "ownership isolation" (F14-008 Security) for every non-Auditor requester. */
  async listByRequester(requestedBy: string): Promise<ExportRecord[]> {
    const all = await this.list();
    return all.filter((record) => record.requestedBy === requestedBy);
  },

  /** Workflow step 1 — "Request export". Always starts "pending"; the caller drives it to completion via `advance`. */
  async request(input: ExportRequestInput): Promise<ExportRecord> {
    await delay(LATENCY.write);
    return db.table<ExportRecord>("exportRecords").insert({
      ...input,
      id: newExportId(),
      status: "pending",
      requestedAt: new Date().toISOString(),
      downloadHistory: [],
    });
  },

  /**
   * Workflow step 2 — "generate". Stands in for the batch export job (Risk:
   * "large result sets ... may require batch processing"): one call moves
   * pending → processing, the next moves processing → completed/failed, so
   * the screen renders a real two-stage async status rather than a flash.
   */
  async advance(id: string): Promise<ExportRecord> {
    await delay(LATENCY.report);
    const table = db.table<ExportRecord>("exportRecords");
    const record = table.get(id);
    if (!record) throw new Error(`No export ${id}`);

    if (record.status === "pending") {
      return table.update(id, { status: "processing" });
    }

    const failed = Math.random() < 0.12;
    return table.update(id, {
      status: failed ? "failed" : "completed",
      generatedAt: failed ? undefined : new Date().toISOString(),
      failureReason: failed
        ? "Data volume exceeded the export threshold — retry with a narrower filter."
        : undefined,
    });
  },

  /** Workflow step 3 — "retrieve/download". Only a completed export can be retrieved; every retrieval is an appended audit event. */
  async recordDownload(id: string, downloadedBy: string): Promise<ExportRecord> {
    await delay(LATENCY.write);
    const table = db.table<ExportRecord>("exportRecords");
    const record = table.get(id);
    if (!record) throw new Error(`No export ${id}`);
    if (record.status !== "completed") throw new Error("Export is not ready for retrieval.");

    const event: ExportDownloadEvent = {
      id: `DL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      downloadedAt: new Date().toISOString(),
      downloadedBy,
    };
    return table.update(id, { downloadHistory: [...record.downloadHistory, event] });
  },
};
