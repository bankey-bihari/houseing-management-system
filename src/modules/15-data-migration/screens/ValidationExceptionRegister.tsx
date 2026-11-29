import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, ShieldOff } from "lucide-react";

import { useCanAct, usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  INITIAL_VALIDATION_RESULT,
  isBatchReady,
  MIGRATION_BATCHES,
  MIGRATION_TEMPLATES,
  type MigrationValidationException,
} from "../mocks/fixtures";

/**
 * F15-001 — Validation Exception Register (screens.md #2): exceptions
 * pending correction, grouped by batch, with per-batch import-readiness —
 * a batch is import-ready once every exception assigned to it is resolved.
 */
export function ValidationExceptionRegister() {
  const badge = usePermission("15");
  const canAct = useCanAct("15", ["F"]);
  const [exceptions, setExceptions] = useState<MigrationValidationException[]>(
    INITIAL_VALIDATION_RESULT.exceptions,
  );

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No Data Migration access"
          description="The exception register is restricted to Super Administrator, with read-only oversight for Engineering Officer and Auditor."
        />
      </PageContainer>
    );
  }

  function resolveException(id: string) {
    setExceptions((prev) => prev.map((e) => (e.id === id ? { ...e, resolved: true } : e)));
    toast.success(`${id} marked resolved`);
  }

  return (
    <PageContainer>
      <PageHeader
        title="Validation Exception Register"
        description="Exceptions pending correction and import-readiness status per batch (F15-001)."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="..">
              <ArrowLeft className="size-4" />
              Back to Templates & Validation
            </Link>
          </Button>
        }
      />

      {MIGRATION_BATCHES.map((batch) => {
        const batchExceptions = exceptions.filter((e) => e.batchId === batch.id);
        const pending = batchExceptions.filter((e) => !e.resolved);
        const ready = isBatchReady(batch.id, exceptions);
        const template = MIGRATION_TEMPLATES.find((t) => t.entityType === batch.entityType);

        return (
          <Card key={batch.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  {batch.id}
                  <Badge variant={ready ? "approve" : "outline"}>
                    {ready ? "Import-ready" : `${pending.length} pending correction`}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {template?.name ?? batch.entityType} — {batch.sourceFileRef} · {batch.totalRecords} rows
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {batchExceptions.length === 0 ? (
                <EmptyState icon={CheckCircle2} title="No exceptions" description="Every row in this batch passed validation." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row no.</TableHead>
                      <TableHead>Field</TableHead>
                      <TableHead>Error</TableHead>
                      <TableHead>Suggested fix</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                      {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {batchExceptions.map((exception) => (
                      <TableRow key={exception.id}>
                        <TableCell className="tabular-nums">{exception.rowNo}</TableCell>
                        <TableCell className="font-mono text-xs">{exception.field}</TableCell>
                        <TableCell>{exception.error}</TableCell>
                        <TableCell className="text-muted-foreground">{exception.suggestedFix}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={exception.resolved ? "approve" : "destructive"}>
                            {exception.resolved ? "Resolved" : "Unresolved"}
                          </Badge>
                        </TableCell>
                        {canAct ? (
                          <TableCell className="text-right">
                            {!exception.resolved ? (
                              <Button variant="outline" size="sm" onClick={() => resolveException(exception.id)}>
                                Mark resolved
                              </Button>
                            ) : null}
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        );
      })}
    </PageContainer>
  );
}
