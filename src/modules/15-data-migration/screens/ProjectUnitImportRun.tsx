import { useState } from "react";
import { toast } from "sonner";
import { Link2Off, PlayCircle, ShieldOff } from "lucide-react";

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
  MIGRATION_BATCHES,
  PROJECT_UNIT_IMPORT_ROWS,
  runProjectUnitImport,
  type ProjectUnitImportOutcome,
  type ProjectUnitImportRunResult,
} from "../mocks/fixtures";

const OUTCOME_LABEL: Record<ProjectUnitImportOutcome, string> = {
  imported: "Imported",
  "skipped-duplicate": "Skipped — duplicate",
  "failed-relationship": "Failed — relationship",
};

const OUTCOME_BADGE: Record<ProjectUnitImportOutcome, "approve" | "outline" | "destructive"> = {
  imported: "approve",
  "skipped-duplicate": "outline",
  "failed-relationship": "destructive",
};

const PROJECT_UNIT_BATCHES = MIGRATION_BATCHES.filter((b) => b.entityType === "project-unit");

/**
 * F15-002 — Project/Unit Bulk Import Run (screens.md #3, List (action)).
 * Relationship validation (a unit must reference an already-imported
 * project — checked against Module 03's live register), duplicate
 * prevention (against Module 04's live register), batch control, and the
 * per-batch imported/skipped/failed result.
 */
export function ProjectUnitImportRun() {
  const badge = usePermission("15");
  const canAct = useCanAct("15", ["F"]);
  const [results, setResults] = useState<Record<string, ProjectUnitImportRunResult>>({});
  const [runningBatchId, setRunningBatchId] = useState<string | null>(null);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No Data Migration access"
          description="Project/unit bulk import is restricted to Super Administrator, with read-only oversight for Engineering Officer and Auditor."
        />
      </PageContainer>
    );
  }

  async function handleRun(batchId: string) {
    setRunningBatchId(batchId);
    await delay(LATENCY.write);
    setResults((prev) => ({ ...prev, [batchId]: runProjectUnitImport(batchId) }));
    setRunningBatchId(null);
    toast.success(`${batchId} import run complete`);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Project / Unit Bulk Import"
        description="Import agreed legacy project and unit rows, preserving required relationships (F15-002)."
      />

      {PROJECT_UNIT_BATCHES.map((batch) => {
        const sourceRows = PROJECT_UNIT_IMPORT_ROWS.filter((r) => r.batchId === batch.id);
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
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Skipped</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.skipped}</p>
                  </div>
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Failed</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.failed}</p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={Link2Off}
                  title="Not run yet"
                  description={canAct ? "Run the import to validate relationships and apply duplicate prevention." : "Awaiting a Super Administrator to run this batch."}
                />
              )}

              {result ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Source unit code</TableHead>
                      <TableHead>Project ref</TableHead>
                      <TableHead>Unit no.</TableHead>
                      <TableHead>Carpet area (sqft)</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Detail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="font-mono text-xs">{row.sourceUnitCode}</TableCell>
                        <TableCell className="font-mono text-xs">{row.projectRef}</TableCell>
                        <TableCell>{row.unitNo}</TableCell>
                        <TableCell className="tabular-nums">{row.carpetAreaSqft}</TableCell>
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
    </PageContainer>
  );
}
