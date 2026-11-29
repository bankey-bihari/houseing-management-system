import { useState } from "react";
import { toast } from "sonner";
import { FileWarning, Link2, PlayCircle, ShieldOff } from "lucide-react";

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
  DOCUMENT_LINK_ROWS,
  MIGRATION_BATCHES,
  runDocumentBulkLink,
  type DocumentLinkOutcome,
  type DocumentLinkRunResult,
} from "../mocks/fixtures";

const OUTCOME_LABEL: Record<DocumentLinkOutcome, string> = {
  linked: "Linked",
  "duplicate-link": "Duplicate link",
  unmatched: "Unmatched",
};

const OUTCOME_BADGE: Record<DocumentLinkOutcome, "approve" | "outline" | "destructive"> = {
  linked: "approve",
  "duplicate-link": "outline",
  unmatched: "destructive",
};

const DOCUMENT_METADATA_BATCHES = MIGRATION_BATCHES.filter((b) => b.entityType === "document-metadata");

/**
 * F15-004 — Document Metadata Bulk Link Run (screens.md #5, List (action)).
 * File + metadata matching against target project/unit/citizen references,
 * the linked/unmatched split, and an unmatched-file resolution list (rows
 * BHMS couldn't match are listed for resolution, not silently dropped —
 * Outputs: "unmatched/duplicate exceptions").
 */
export function DocumentBulkLinkRun() {
  const badge = usePermission("15");
  const canAct = useCanAct("15", ["F"]);
  const [results, setResults] = useState<Record<string, DocumentLinkRunResult>>({});
  const [runningBatchId, setRunningBatchId] = useState<string | null>(null);
  const [resolvedRowIds, setResolvedRowIds] = useState<Set<string>>(new Set());

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No Data Migration access"
          description="Document metadata bulk link is restricted to Super Administrator, with read-only oversight for Engineering Officer and Auditor."
        />
      </PageContainer>
    );
  }

  async function handleRun(batchId: string) {
    setRunningBatchId(batchId);
    await delay(LATENCY.write);
    setResults((prev) => ({ ...prev, [batchId]: runDocumentBulkLink(batchId) }));
    setRunningBatchId(null);
    toast.success(`${batchId} link run complete`);
  }

  function markResolved(rowId: string) {
    setResolvedRowIds((prev) => new Set(prev).add(rowId));
    toast.success(`${rowId} marked resolved`);
  }

  const unmatchedRows = Object.values(results).flatMap((r) => r.rows.filter((row) => row.outcome === "unmatched"));

  return (
    <PageContainer>
      <PageHeader
        title="Document Metadata Bulk Link"
        description="Match supplied digital files and metadata to migrated projects, units, and citizens (F15-004)."
      />

      {DOCUMENT_METADATA_BATCHES.map((batch) => {
        const sourceRows = DOCUMENT_LINK_ROWS.filter((r) => r.batchId === batch.id);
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
                  {result ? "Re-run batch" : "Run link"}
                </Button>
              ) : null}
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {result ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Linked</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.linked}</p>
                  </div>
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Duplicate link</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.duplicates}</p>
                  </div>
                  <div className="rounded-md border border-border px-4 py-3">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Unmatched</p>
                    <p className="text-2xl font-semibold tabular-nums">{result.unmatched}</p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={Link2}
                  title="Not run yet"
                  description={canAct ? "Run the link to match files/metadata against target references." : "Awaiting a Super Administrator to run this batch."}
                />
              )}

              {result ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>File</TableHead>
                      <TableHead>Document type</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Outcome</TableHead>
                      <TableHead>Detail</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.rows.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="max-w-xs truncate font-mono text-xs">{row.fileRef}</TableCell>
                        <TableCell>{row.documentType}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {row.targetType}:{row.targetRef}
                        </TableCell>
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
          <CardTitle>Unmatched-file resolution list</CardTitle>
          <CardDescription>Files BHMS couldn't match to a target reference — resolve metadata and re-link.</CardDescription>
        </CardHeader>
        <CardContent>
          {unmatchedRows.length === 0 ? (
            <EmptyState
              icon={FileWarning}
              title="No unmatched files"
              description="Run a link batch above — any file that can't be matched to a target reference will appear here."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Document type</TableHead>
                  <TableHead>Target supplied</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {unmatchedRows.map((row) => {
                  const resolved = resolvedRowIds.has(row.id);
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="max-w-xs truncate font-mono text-xs">{row.fileRef}</TableCell>
                      <TableCell>{row.documentType}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {row.targetType}:{row.targetRef}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.reason}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={resolved ? "approve" : "destructive"}>{resolved ? "Resolved" : "Unresolved"}</Badge>
                      </TableCell>
                      {canAct ? (
                        <TableCell className="text-right">
                          {!resolved ? (
                            <Button variant="outline" size="sm" onClick={() => markResolved(row.id)}>
                              Mark resolved
                            </Button>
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
