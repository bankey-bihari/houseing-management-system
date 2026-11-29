import type { ExportRecord } from "@/domain/types";

/**
 * F14-008 — seed export audit history across formats/statuses/sources/
 * requesters so the history table is demoable on first load. Live requests
 * made from the screen always start "pending" and advance at runtime
 * (`exportsGateway.request`/`advance`) — these seeds cover the settled
 * outcomes (completed/failed) an async job reaches over time.
 */
export const SEED_EXPORT_RECORDS: ExportRecord[] = [
  {
    id: "EXP-0001",
    requestedBy: "superAdmin",
    requestedByLabel: "Super Administrator",
    sourceView: "management",
    sourceLabel: "Management Dashboard",
    format: "pdf",
    filtersApplied: { zone: "North", dateRange: { from: "2026-01-01", to: "2026-06-30" } },
    status: "completed",
    requestedAt: "2026-07-01T09:00:00Z",
    generatedAt: "2026-07-01T09:00:42Z",
    downloadHistory: [{ id: "DL-0001", downloadedAt: "2026-07-01T09:05:00Z", downloadedBy: "superAdmin" }],
  },
  {
    id: "EXP-0002",
    requestedBy: "accountsOfficer",
    requestedByLabel: "Accounts Officer",
    sourceView: "accounts",
    sourceLabel: "Accounts Dashboard",
    format: "excel",
    filtersApplied: { dateRange: { from: "2026-04-01", to: "2026-06-30" } },
    status: "completed",
    requestedAt: "2026-07-10T11:20:00Z",
    generatedAt: "2026-07-10T11:20:38Z",
    downloadHistory: [],
  },
  {
    id: "EXP-0003",
    requestedBy: "engineeringOfficer",
    requestedByLabel: "Engineering Officer",
    sourceView: "engineering",
    sourceLabel: "Engineering Dashboard",
    format: "pdf",
    filtersApplied: { zone: "East" },
    status: "failed",
    requestedAt: "2026-07-15T14:05:00Z",
    failureReason: "Data volume exceeded the export threshold — retry with a narrower filter.",
    downloadHistory: [],
  },
  {
    id: "EXP-0004",
    requestedBy: "CIT-3001",
    requestedByLabel: "Citizen",
    sourceView: "citizen",
    sourceLabel: "Citizen Dashboard",
    format: "pdf",
    filtersApplied: {},
    status: "completed",
    requestedAt: "2026-07-18T08:30:00Z",
    generatedAt: "2026-07-18T08:30:25Z",
    downloadHistory: [{ id: "DL-0002", downloadedAt: "2026-07-18T08:31:00Z", downloadedBy: "CIT-3001" }],
  },
];
