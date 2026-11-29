import { useState } from "react";
import { toast } from "sonner";
import { PlayCircle, ShieldOff, UserCheck, UserRoundSearch } from "lucide-react";

import { useCanAct, usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { delay, LATENCY } from "@/mocks/delay";
import {
  BOOKING_APPLICANT_IMPORT_ROWS,
  MIGRATION_BATCHES,
  runBookingApplicantImport,
  type BookingApplicantImportOutcome,
  type BookingApplicantImportRunResult,
} from "../mocks/fixtures";

const OUTCOME_LABEL: Record<BookingApplicantImportOutcome, string> = {
  imported: "Imported",
  "duplicate-identity": "Rejected — duplicate identity",
  "unresolved-link": "Unresolved link",
};

const OUTCOME_BADGE: Record<BookingApplicantImportOutcome, "approve" | "outline" | "destructive"> = {
  imported: "approve",
  "duplicate-identity": "destructive",
  "unresolved-link": "outline",
};

type BdaDecision = "pending" | "approved" | "rejected";

const DECISION_LABEL: Record<BdaDecision, string> = {
  pending: "Awaiting BDA decision",
  approved: "Approved for manual mapping",
  rejected: "Rejected by BDA",
};

const DECISION_BADGE: Record<BdaDecision, "outline" | "approve" | "destructive"> = {
  pending: "outline",
  approved: "approve",
  rejected: "destructive",
};

const BOOKING_APPLICANT_BATCHES = MIGRATION_BATCHES.filter((b) => b.entityType === "booking-applicant");

/**
 * F15-003 — Booking/Applicant Bulk Import Run (screens.md #4, List (action)).
 * Identity/ownership checks (duplicate PAN/mobile within the extract),
 * project/unit linking against Module 04's migrated inventory, and an
 * unresolved-link register for records BHMS couldn't auto-link, held for a
 * BDA decision rather than being silently dropped (Business Rule: "unavailable
 * history is not reconstructed" — but nothing is discarded without a record).
 */
export function BookingApplicantImportRun() {
  const badge = usePermission("15");
  const canAct = useCanAct("15", ["F"]);
  const [results, setResults] = useState<Record<string, BookingApplicantImportRunResult>>({});
  const [runningBatchId, setRunningBatchId] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<Record<string, BdaDecision>>({});

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No Data Migration access"
          description="Booking/applicant bulk import is restricted to Super Administrator, with read-only oversight for Engineering Officer and Auditor."
        />
      </PageContainer>
    );
  }

  async function handleRun(batchId: string) {
    setRunningBatchId(batchId);
    await delay(LATENCY.write);
    setResults((prev) => ({ ...prev, [batchId]: runBookingApplicantImport(batchId) }));
    setRunningBatchId(null);
    toast.success(`${batchId} import run complete`);
  }

  function decide(rowId: string, decision: BdaDecision) {
    setDecisions((prev) => ({ ...prev, [rowId]: decision }));
    toast.success(`${rowId} — ${DECISION_LABEL[decision].toLowerCase()}`);
  }

  const unresolvedRows = Object.values(results).flatMap((r) => r.rows.filter((row) => row.outcome === "unresolved-link"));

  return (
    <PageContainer>
      <PageHeader
        title="Booking / Applicant Bulk Import"
        description="Link legacy applicant and booking records to migrated inventory where reliable identifiers exist (F15-003)."
      />

      {BOOKING_APPLICANT_BATCHES.map((batch) => {
        const sourceRows = BOOKING_APPLICANT_IMPORT_ROWS.filter((r) => r.batchId === batch.id);
        const result = results[batch.id];
        const isRunning = runningBatchId === batch.id;

        return (
          <Card key={batch.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{batch.id}</CardTitle>
                <CardDescription>
                  {batch.sourceFileRef} · {sourceRows.length} rows
                </CardDescription>
              </div>
              {canAct ? (
                <Button type="button" variant="outline" size="sm" onClick={() => handleRun(batch.id)} disabled={isRunning}>
                  <PlayCircle className={isRunning ? "size-3.5 animate-spin" : "size-3.5"} />
                  {result ? "Re-run batch" : "Run import"}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {result ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Imported</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.imported}</p>
                  </div>
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Rejected — duplicate</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.duplicates}</p>
                  </div>
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Unresolved link</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.unresolved}</p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={UserRoundSearch}
                  title="Not run yet"
                  description={canAct ? "Run the import to apply identity checks and link against migrated inventory." : "Awaiting a Super Administrator to run this batch."}
                />
              )}

              {result ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Source booking code</TableHead>
                      <TableHead>Applicant</TableHead>
                      <TableHead>Unit ref</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Detail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs">{row.sourceBookingCode}</TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span>{row.applicantName}</span>
                            <span className="text-xs text-muted-foreground">{row.applicantMobile}</span>
                          </div>
                          {row.matchedCitizenId ? (
                            <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                              <UserCheck className="size-3" /> Matches {row.matchedCitizenId}
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell>{row.unitRef}</TableCell>
                        <TableCell className="text-muted-foreground">{row.bookingStatus}</TableCell>
                        <TableCell>
                          <Badge variant={OUTCOME_BADGE[row.outcome]}>{OUTCOME_LABEL[row.outcome]}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{row.reason}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : null}
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle>Unresolved-link register</CardTitle>
          <CardDescription>Records BHMS couldn't auto-link to migrated inventory — held for a BDA decision.</CardDescription>
        </CardHeader>
        <CardContent>
          {unresolvedRows.length === 0 ? (
            <EmptyState
              icon={UserRoundSearch}
              title="No unresolved links"
              description="Run an import batch above — any row that can't be linked to migrated inventory will appear here."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Source booking code</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Unit ref supplied</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead>BDA decision</TableHead>
                  {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {unresolvedRows.map((row) => {
                  const decision = decisions[row.id] ?? "pending";
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="font-mono text-xs">{row.sourceBookingCode}</TableCell>
                      <TableCell>{row.applicantName}</TableCell>
                      <TableCell className="font-mono text-xs">{row.unitRef}</TableCell>
                      <TableCell className="text-muted-foreground">{row.reason}</TableCell>
                      <TableCell>
                        <Badge variant={DECISION_BADGE[decision]}>{DECISION_LABEL[decision]}</Badge>
                      </TableCell>
                      {canAct ? (
                        <TableCell className="text-right">
                          {decision === "pending" ? (
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => decide(row.id, "approved")}>
                                Approve mapping
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => decide(row.id, "rejected")}>
                                Reject
                              </Button>
                            </div>
                          ) : null}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
