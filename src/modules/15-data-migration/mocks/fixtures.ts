/**
 * Fixtures for Module 15 (Data Migration) — the Phase 3 stub screens built
 * to demo depth (docs/07-BUILD-SEQUENCE.md). Counts match the MigrationBatch
 * MIG-0001 example in modules/15 mock-data.md.
 */

import { PROJECTS } from "@/modules/03-housing-project-management/mocks/fixtures";
import { UNITS } from "@/modules/04-flats-villas-inventory-status/mocks/fixtures";
import { CITIZENS } from "@/modules/06-citizen-registration-portal/mocks/fixtures";

export type MigrationTemplateEntity = "project-unit" | "booking-applicant" | "document-metadata";

export interface MigrationTemplate {
  id: string;
  entityType: MigrationTemplateEntity;
  name: string;
  fileName: string;
  description: string;
}

export const MIGRATION_TEMPLATES: MigrationTemplate[] = [
  {
    id: "TPL-PROJECT-UNIT",
    entityType: "project-unit",
    name: "Project / Unit Extract",
    fileName: "bhms-migration-project-unit-template.xlsx",
    description: "Legacy project master + unit inventory, one row per unit (F15-002).",
  },
  {
    id: "TPL-BOOKING-APPLICANT",
    entityType: "booking-applicant",
    name: "Booking / Applicant Extract",
    fileName: "bhms-migration-booking-applicant-template.xlsx",
    description: "Legacy bookings with linked applicant identity fields (F15-003).",
  },
  {
    id: "TPL-DOCUMENT-METADATA",
    entityType: "document-metadata",
    name: "Document Metadata Extract",
    fileName: "bhms-migration-document-metadata-template.xlsx",
    description: "Document index rows for bulk linking to migrated records (F15-004).",
  },
];

/** MigrationBatch — modules/15 mock-data.md. One batch per uploaded extract. */
export type MigrationBatchStatus = "validating" | "ready" | "imported" | "reconciled";

export interface MigrationBatch {
  id: string;
  entityType: MigrationTemplateEntity;
  sourceFileRef: string;
  totalRecords: number;
  status: MigrationBatchStatus;
}

export interface MigrationValidationException {
  id: string;
  batchId: string;
  rowNo: number;
  field: string;
  error: string;
  suggestedFix: string;
  resolved: boolean;
}

export interface MigrationValidationResult {
  rowsValidated: number;
  rowsPassed: number;
  rowsFailed: number;
  exceptions: MigrationValidationException[];
  lastRunAt: string;
}

export const MIGRATION_BATCHES: MigrationBatch[] = [
  {
    id: "MIG-0001",
    entityType: "project-unit",
    sourceFileRef: "/migration/uploads/units-batch-01.csv",
    totalRecords: 240,
    status: "validating",
  },
  {
    id: "MIG-0002",
    entityType: "booking-applicant",
    sourceFileRef: "/migration/uploads/bookings-batch-01.csv",
    totalRecords: 96,
    status: "validating",
  },
  {
    id: "MIG-0003",
    entityType: "project-unit",
    sourceFileRef: "/migration/uploads/units-batch-02.csv",
    totalRecords: 2,
    status: "validating",
  },
  {
    id: "MIG-0004",
    entityType: "document-metadata",
    sourceFileRef: "/migration/uploads/documents-batch-01.csv",
    totalRecords: 6,
    status: "validating",
  },
];

const SEED_EXCEPTIONS: MigrationValidationException[] = [
  {
    id: "EXC-0001",
    batchId: "MIG-0001",
    rowNo: 42,
    field: "unitNumber",
    error: "Duplicates an existing active unit in the same project",
    suggestedFix: "Confirm intended unit or append block suffix (e.g. A-104-B)",
    resolved: false,
  },
  {
    id: "EXC-0002",
    batchId: "MIG-0001",
    rowNo: 58,
    field: "carpetAreaSqft",
    error: "Value is zero or blank",
    suggestedFix: "Supply carpet area from the sanctioned plan; cannot be defaulted",
    resolved: false,
  },
  {
    id: "EXC-0003",
    batchId: "MIG-0002",
    rowNo: 103,
    field: "applicantPan",
    error: "PAN format invalid (expected AAAAA9999A)",
    suggestedFix: "Re-enter PAN from the applicant's KYC document",
    resolved: false,
  },
  {
    id: "EXC-0004",
    batchId: "MIG-0002",
    rowNo: 187,
    field: "projectCode",
    error: "Project code not found in target reference data",
    suggestedFix: "Map to the nearest matching project or register it in Module 03 first",
    resolved: false,
  },
];

const ROWS_VALIDATED = MIGRATION_BATCHES.reduce((sum, b) => sum + b.totalRecords, 0);

/** Fresh validation-result object seeded from SEED_EXCEPTIONS — every call gets its own array/object refs. */
function seedResult(): MigrationValidationResult {
  return {
    rowsValidated: ROWS_VALIDATED,
    rowsPassed: ROWS_VALIDATED - SEED_EXCEPTIONS.length,
    rowsFailed: SEED_EXCEPTIONS.length,
    exceptions: SEED_EXCEPTIONS.map((e) => ({ ...e })),
    lastRunAt: new Date().toISOString(),
  };
}

export const INITIAL_VALIDATION_RESULT: MigrationValidationResult = seedResult();

/** Mock validation/revalidation check — no real parsing, just re-seeds with a fresh timestamp. */
export function runMockValidation(): MigrationValidationResult {
  return seedResult();
}

/** Import-readiness (F15-001 Outputs) — a batch is ready once every exception assigned to it is resolved. */
export function isBatchReady(batchId: string, exceptions: MigrationValidationException[]): boolean {
  return exceptions.filter((e) => e.batchId === batchId).every((e) => e.resolved);
}

/**
 * F15-002 — Project/Unit Bulk Import. Source rows per project-unit batch;
 * `projectRef` and `unitNo` are the raw legacy-extract values a row supplies,
 * checked at import time against Module 03/04's live registers (the "target
 * reference data" F15-001's Dependencies section names).
 */
export interface ProjectUnitImportRow {
  id: string;
  batchId: string;
  sourceUnitCode: string;
  projectRef: string;
  unitNo: string;
  carpetAreaSqft: number;
}

export const PROJECT_UNIT_IMPORT_ROWS: ProjectUnitImportRow[] = [
  { id: "ROW-3101", batchId: "MIG-0001", sourceUnitCode: "LEG-U-3101", projectRef: "PRJ-0002", unitNo: "V-12", carpetAreaSqft: 1800 },
  { id: "ROW-3102", batchId: "MIG-0001", sourceUnitCode: "LEG-U-3102", projectRef: "PRJ-0002", unitNo: "V-45", carpetAreaSqft: 1550 },
  { id: "ROW-3103", batchId: "MIG-0001", sourceUnitCode: "LEG-U-3103", projectRef: "PRJ-0099", unitNo: "V-46", carpetAreaSqft: 1600 },
  { id: "ROW-3104", batchId: "MIG-0001", sourceUnitCode: "LEG-U-3104", projectRef: "PRJ-0002", unitNo: "V-47", carpetAreaSqft: 1420 },
  { id: "ROW-4001", batchId: "MIG-0003", sourceUnitCode: "LEG-U-4001", projectRef: "PRJ-0001", unitNo: "A-201", carpetAreaSqft: 900 },
  { id: "ROW-4002", batchId: "MIG-0003", sourceUnitCode: "LEG-U-4002", projectRef: "PRJ-0001", unitNo: "A-999", carpetAreaSqft: 920 },
];

export type ProjectUnitImportOutcome = "imported" | "skipped-duplicate" | "failed-relationship";

export interface ProjectUnitImportResultRow extends ProjectUnitImportRow {
  outcome: ProjectUnitImportOutcome;
  reason: string;
}

export interface ProjectUnitImportRunResult {
  batchId: string;
  imported: number;
  skipped: number;
  failed: number;
  rows: ProjectUnitImportResultRow[];
  lastRunAt: string;
}

const KNOWN_PROJECT_IDS = new Set(PROJECTS.map((p) => p.id));

/**
 * Relationship validation (units must reference an imported project) +
 * duplicate prevention (unitNo already on that project, in Module 04's
 * register or earlier in the same run) — F15-002 Validations. Recomputed
 * fresh each run so "Run import" is idempotent/restartable per its NFR.
 */
export function runProjectUnitImport(batchId: string): ProjectUnitImportRunResult {
  const seenUnitNos = new Set<string>();
  const rows = PROJECT_UNIT_IMPORT_ROWS.filter((row) => row.batchId === batchId).map((row) => {
    const key = `${row.projectRef}:${row.unitNo}`;
    let outcome: ProjectUnitImportOutcome;
    let reason: string;
    if (!KNOWN_PROJECT_IDS.has(row.projectRef)) {
      outcome = "failed-relationship";
      reason = `${row.projectRef} is not an imported project — register it in Module 03 first`;
    } else if (
      seenUnitNos.has(key) ||
      UNITS.some((u) => u.projectId === row.projectRef && u.unitNo === row.unitNo)
    ) {
      outcome = "skipped-duplicate";
      reason = `Unit ${row.unitNo} already exists on ${row.projectRef}`;
    } else {
      outcome = "imported";
      reason = `Linked to ${row.projectRef}`;
      seenUnitNos.add(key);
    }
    return { ...row, outcome, reason };
  });

  return {
    batchId,
    imported: rows.filter((r) => r.outcome === "imported").length,
    skipped: rows.filter((r) => r.outcome === "skipped-duplicate").length,
    failed: rows.filter((r) => r.outcome === "failed-relationship").length,
    rows,
    lastRunAt: new Date().toISOString(),
  };
}

/**
 * F15-003 — Booking/Applicant Bulk Import. Source rows for the MIG-0002
 * booking-applicant batch; `unitRef` is the legacy unit code a row supplies,
 * checked against Module 04's live register ("migrated inventory").
 */
export interface BookingApplicantImportRow {
  id: string;
  batchId: string;
  sourceBookingCode: string;
  applicantName: string;
  applicantMobile: string;
  applicantPan: string;
  unitRef: string;
  bookingStatus: string;
}

export const BOOKING_APPLICANT_IMPORT_ROWS: BookingApplicantImportRow[] = [
  { id: "ROW-B1", batchId: "MIG-0002", sourceBookingCode: "LEG-BKG-201", applicantName: "Ramesh Kumar", applicantMobile: "9876543210", applicantPan: "ABCPK1234E", unitRef: "V-15", bookingStatus: "confirmed" },
  { id: "ROW-B2", batchId: "MIG-0002", sourceBookingCode: "LEG-BKG-202", applicantName: "Ramesh Kumar", applicantMobile: "9876543210", applicantPan: "ABCPK1234E", unitRef: "V-18", bookingStatus: "confirmed" },
  { id: "ROW-B3", batchId: "MIG-0002", sourceBookingCode: "LEG-BKG-203", applicantName: "Lakshmi Narayan", applicantMobile: "9123456780", applicantPan: "XYZAB5678F", unitRef: "V-99", bookingStatus: "confirmed" },
  { id: "ROW-B4", batchId: "MIG-0002", sourceBookingCode: "LEG-BKG-204", applicantName: "Farhan Sheikh", applicantMobile: "9988776655", applicantPan: "PQRSX4321Z", unitRef: "A-201", bookingStatus: "pending-payment" },
];

export type BookingApplicantImportOutcome = "imported" | "duplicate-identity" | "unresolved-link";

export interface BookingApplicantImportResultRow extends BookingApplicantImportRow {
  outcome: BookingApplicantImportOutcome;
  reason: string;
  /** Informational — an existing Module 06 profile the mobile/PAN already matches, if any (ownership check). */
  matchedCitizenId?: string;
}

export interface BookingApplicantImportRunResult {
  batchId: string;
  imported: number;
  duplicates: number;
  unresolved: number;
  rows: BookingApplicantImportResultRow[];
  lastRunAt: string;
}

/**
 * Identity/ownership checks (duplicate PAN/mobile within the batch) +
 * project/unit linking against Module 04's live register — F15-003
 * Validations. Rows that fail linkage are surfaced separately as the
 * unresolved-link register, for a BDA decision rather than an auto-reject.
 */
export function runBookingApplicantImport(batchId: string): BookingApplicantImportRunResult {
  const seenIdentities = new Set<string>();
  const rows = BOOKING_APPLICANT_IMPORT_ROWS.filter((row) => row.batchId === batchId).map((row) => {
    const identityKey = `${row.applicantPan}:${row.applicantMobile}`;
    const matchedCitizen = CITIZENS.find((c) => c.mobile === row.applicantMobile || c.pan === row.applicantPan);
    const unit = UNITS.find((u) => u.unitNo === row.unitRef);

    let outcome: BookingApplicantImportOutcome;
    let reason: string;
    if (seenIdentities.has(identityKey)) {
      outcome = "duplicate-identity";
      reason = `${row.applicantPan} / ${row.applicantMobile} already claimed by an earlier row in this batch`;
    } else if (!unit) {
      outcome = "unresolved-link";
      reason = `${row.unitRef} does not match any migrated unit — needs a BDA mapping decision`;
    } else {
      outcome = "imported";
      reason = `Linked to ${unit.projectId} / ${unit.unitNo}`;
    }
    seenIdentities.add(identityKey);

    return { ...row, outcome, reason, matchedCitizenId: matchedCitizen?.id };
  });

  return {
    batchId,
    imported: rows.filter((r) => r.outcome === "imported").length,
    duplicates: rows.filter((r) => r.outcome === "duplicate-identity").length,
    unresolved: rows.filter((r) => r.outcome === "unresolved-link").length,
    rows,
    lastRunAt: new Date().toISOString(),
  };
}

/**
 * F15-004 — Document Metadata Bulk Link. Source rows for the MIG-0004
 * document-metadata batch; `targetType`/`targetRef` are the raw legacy
 * extract values a row supplies, matched at link time against Module
 * 03/04/06's live registers (no physical scanning — Business Rule).
 */
export type DocumentLinkTargetType = "project" | "unit" | "citizen";

export interface DocumentLinkRow {
  id: string;
  batchId: string;
  fileRef: string;
  documentType: string;
  targetType: DocumentLinkTargetType;
  targetRef: string;
}

export const DOCUMENT_LINK_ROWS: DocumentLinkRow[] = [
  { id: "ROW-D1", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/sale-deed-prj0002.pdf", documentType: "Sale Deed", targetType: "project", targetRef: "PRJ-0002" },
  { id: "ROW-D2", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/unit-photo-v15.jpg", documentType: "Unit Photo", targetType: "unit", targetRef: "V-15" },
  { id: "ROW-D3", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/kyc-ramesh.pdf", documentType: "Applicant KYC", targetType: "citizen", targetRef: "9876543210" },
  { id: "ROW-D4", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/kyc-ramesh.pdf", documentType: "Applicant KYC", targetType: "citizen", targetRef: "9876543210" },
  { id: "ROW-D5", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/unit-photo-v99.jpg", documentType: "Unit Photo", targetType: "unit", targetRef: "V-99" },
  { id: "ROW-D6", batchId: "MIG-0004", fileRef: "/migration/uploads/docs/noc-unknown.pdf", documentType: "NOC", targetType: "citizen", targetRef: "9000000000" },
];

export type DocumentLinkOutcome = "linked" | "duplicate-link" | "unmatched";

export interface DocumentLinkResultRow extends DocumentLinkRow {
  outcome: DocumentLinkOutcome;
  reason: string;
}

export interface DocumentLinkRunResult {
  batchId: string;
  linked: number;
  duplicates: number;
  unmatched: number;
  rows: DocumentLinkResultRow[];
  lastRunAt: string;
}

function findTarget(targetType: DocumentLinkTargetType, targetRef: string): string | undefined {
  if (targetType === "project") return PROJECTS.find((p) => p.id === targetRef)?.id;
  if (targetType === "unit") return UNITS.find((u) => u.unitNo === targetRef)?.id;
  return CITIZENS.find((c) => c.mobile === targetRef || c.pan === targetRef)?.id;
}

/**
 * File + metadata matching against target references (project/unit/citizen
 * registers) + duplicate-link prevention — F15-004 Validations. Unmatched
 * rows feed the unmatched-file resolution list rather than being discarded.
 */
export function runDocumentBulkLink(batchId: string): DocumentLinkRunResult {
  const seenLinks = new Set<string>();
  const rows = DOCUMENT_LINK_ROWS.filter((row) => row.batchId === batchId).map((row) => {
    const linkKey = `${row.fileRef}:${row.targetType}:${row.targetRef}`;
    const targetId = findTarget(row.targetType, row.targetRef);

    let outcome: DocumentLinkOutcome;
    let reason: string;
    if (seenLinks.has(linkKey)) {
      outcome = "duplicate-link";
      reason = `${row.fileRef} already linked to this ${row.targetType} earlier in the batch`;
    } else if (!targetId) {
      outcome = "unmatched";
      reason = `No migrated ${row.targetType} matches "${row.targetRef}"`;
    } else {
      outcome = "linked";
      reason = `Linked to ${row.targetType} ${targetId}`;
    }
    seenLinks.add(linkKey);

    return { ...row, outcome, reason };
  });

  return {
    batchId,
    linked: rows.filter((r) => r.outcome === "linked").length,
    duplicates: rows.filter((r) => r.outcome === "duplicate-link").length,
    unmatched: rows.filter((r) => r.outcome === "unmatched").length,
    rows,
    lastRunAt: new Date().toISOString(),
  };
}

/**
 * F15-005 — Trial, Final Reconciliation & Cutover. Per-entity reconciliation
 * pulls its "target" gap live from each entity's own import/link run
 * functions (F15-002–F15-004) rather than a separate hand-maintained count,
 * so the checklist can never drift from what those screens would report.
 */
export interface CutoverEntitySummary {
  entityType: MigrationTemplateEntity;
  sourceCount: number;
  targetCount: number;
  gapCount: number;
  sampleSize: number;
  openExceptions: number;
}

/** Current source-target reconciliation for one entity, live off the batch/exception/run fixtures. */
export function getCutoverEntitySummary(entityType: MigrationTemplateEntity): CutoverEntitySummary {
  const batches = MIGRATION_BATCHES.filter((b) => b.entityType === entityType);
  const sourceCount = batches.reduce((sum, b) => sum + b.totalRecords, 0);

  let gapCount = 0;
  if (entityType === "project-unit") {
    for (const b of batches) {
      const r = runProjectUnitImport(b.id);
      gapCount += r.failed + r.skipped;
    }
  } else if (entityType === "booking-applicant") {
    for (const b of batches) {
      const r = runBookingApplicantImport(b.id);
      gapCount += r.unresolved + r.duplicates;
    }
  } else {
    for (const b of batches) {
      const r = runDocumentBulkLink(b.id);
      gapCount += r.unmatched + r.duplicates;
    }
  }

  const openExceptions = SEED_EXCEPTIONS.filter(
    (e) => !e.resolved && batches.some((b) => b.id === e.batchId),
  ).length;

  return {
    entityType,
    sourceCount,
    targetCount: Math.max(sourceCount - gapCount, 0),
    gapCount,
    sampleSize: Math.max(Math.round(sourceCount * 0.05), 2),
    openExceptions,
  };
}

/** The vendor's already-completed trial load — a fixed historical snapshot, not recomputed. */
export interface CutoverTrialSnapshot {
  entityType: MigrationTemplateEntity;
  ranAt: string;
  matched: number;
  gap: number;
}

export const CUTOVER_TRIAL_RUNS: CutoverTrialSnapshot[] = [
  { entityType: "project-unit", ranAt: "2026-07-10T09:30:00.000Z", matched: 233, gap: 9 },
  { entityType: "booking-applicant", ranAt: "2026-07-11T11:00:00.000Z", matched: 90, gap: 6 },
  { entityType: "document-metadata", ranAt: "2026-07-12T14:15:00.000Z", matched: 2, gap: 4 },
];
