import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, ClipboardCheck, PlayCircle, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { useCanAct, usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { delay, LATENCY } from "@/mocks/delay";
import {
  CUTOVER_TRIAL_RUNS,
  MIGRATION_TEMPLATES,
  getCutoverEntitySummary,
  type MigrationTemplateEntity,
} from "../mocks/fixtures";

const ENTITY_TYPES: MigrationTemplateEntity[] = ["project-unit", "booking-applicant", "document-metadata"];

interface FinalRun {
  matched: number;
  gap: number;
  ranAt: string;
}

interface SignOffRecord {
  signedBy: string;
  role: string;
  signedAt: string;
}

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * F15-005 — Trial, Final Reconciliation & Cutover Checklist (screens.md #6,
 * Dashboard/checklist). Per docs/07-BUILD-SEQUENCE.md this is the one Module
 * 15 flow explicitly called out as "not needed at stub depth" — built here
 * on direct request. Count/sample reconciliation per entity, exception
 * closure status, a trial-vs-final run comparison, and sign-off evidence —
 * the Business Rule gate ("final cutover proceeds only after agreed
 * reconciliation criteria and BDA approvals are met") is enforced by
 * disabling each entity's "Run final load" until its sample is verified and
 * its exceptions are closed, and by disabling sign-off until every entity
 * has a completed final run.
 */
export function CutoverChecklist() {
  const badge = usePermission("15");
  const canAct = useCanAct("15", ["F"]);
  const { identity } = useIdentity();

  const [sampleVerified, setSampleVerified] = useState<Record<MigrationTemplateEntity, boolean>>({
    "project-unit": false,
    "booking-applicant": false,
    "document-metadata": false,
  });
  const [finalRuns, setFinalRuns] = useState<Partial<Record<MigrationTemplateEntity, FinalRun>>>({});
  const [runningEntity, setRunningEntity] = useState<MigrationTemplateEntity | null>(null);
  const [signOff, setSignOff] = useState<SignOffRecord | null>(null);
  const [isSigningOff, setIsSigningOff] = useState(false);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No Data Migration access"
          description="The cutover checklist is restricted to Super Administrator, with read-only oversight for Engineering Officer and Auditor."
        />
      </PageContainer>
    );
  }

  const summaries = ENTITY_TYPES.map((entityType) => getCutoverEntitySummary(entityType));
  const allFinalRunsDone = ENTITY_TYPES.every((entityType) => finalRuns[entityType]);
  const anyOpenExceptions = summaries.some((s) => s.openExceptions > 0);

  async function runFinalLoad(entityType: MigrationTemplateEntity) {
    setRunningEntity(entityType);
    await delay(LATENCY.write);
    const summary = getCutoverEntitySummary(entityType);
    setFinalRuns((prev) => ({
      ...prev,
      [entityType]: { matched: summary.targetCount, gap: summary.gapCount, ranAt: new Date().toISOString() },
    }));
    setRunningEntity(null);
    toast.success(`${MIGRATION_TEMPLATES.find((t) => t.entityType === entityType)?.name ?? entityType} final load complete`);
  }

  async function recordSignOff() {
    setIsSigningOff(true);
    await delay(LATENCY.write);
    setSignOff({ signedBy: identity.label, role: identity.label, signedAt: new Date().toISOString() });
    setIsSigningOff(false);
    toast.success("Cutover sign-off recorded");
  }

  return (
    <PageContainer>
      <PageHeader
        title="Trial / Final Reconciliation & Cutover Checklist"
        description="Source-target reconciliation, exception closure, and sign-off evidence before go-live (F15-005)."
      />

      {summaries.map((summary) => {
        const template = MIGRATION_TEMPLATES.find((t) => t.entityType === summary.entityType);
        const trial = CUTOVER_TRIAL_RUNS.find((t) => t.entityType === summary.entityType);
        const final = finalRuns[summary.entityType];
        const isRunning = runningEntity === summary.entityType;
        const readyForFinal = sampleVerified[summary.entityType] && summary.openExceptions === 0;

        return (
          <Card key={summary.entityType}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{template?.name ?? summary.entityType}</CardTitle>
                <CardDescription>Count/sample reconciliation and exception closure.</CardDescription>
              </div>
              <Badge variant={readyForFinal ? "approve" : "outline"}>
                {readyForFinal ? "Ready for final load" : `${summary.openExceptions} exception(s) / sample pending`}
              </Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="rounded-md border border-border px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Source count</p>
                  <p className="text-2xl font-semibold tabular-nums">{summary.sourceCount}</p>
                </div>
                <div className="rounded-md border border-border px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Target count</p>
                  <p className="text-2xl font-semibold tabular-nums">{summary.targetCount}</p>
                </div>
                <div className="rounded-md border border-border px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Variance</p>
                  <p className="text-2xl font-semibold tabular-nums">{summary.gapCount}</p>
                </div>
                <div className="rounded-md border border-border px-4 py-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Open exceptions</p>
                  <p className="text-2xl font-semibold tabular-nums">{summary.openExceptions}</p>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={sampleVerified[summary.entityType]}
                  disabled={!canAct}
                  onCheckedChange={(checked) =>
                    setSampleVerified((prev) => ({ ...prev, [summary.entityType]: checked === true }))
                  }
                />
                Sample of {summary.sampleSize} records manually verified against source
              </label>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Run</TableHead>
                    <TableHead>Ran at</TableHead>
                    <TableHead className="text-right">Matched</TableHead>
                    <TableHead className="text-right">Gap</TableHead>
                    {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>Trial load</TableCell>
                    <TableCell className="text-muted-foreground">{trial ? formatTimestamp(trial.ranAt) : "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{trial?.matched ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{trial?.gap ?? "—"}</TableCell>
                    {canAct ? <TableCell /> : null}
                  </TableRow>
                  <TableRow>
                    <TableCell>Final load</TableCell>
                    <TableCell className="text-muted-foreground">{final ? formatTimestamp(final.ranAt) : "Not run"}</TableCell>
                    <TableCell className="text-right tabular-nums">{final?.matched ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{final?.gap ?? "—"}</TableCell>
                    {canAct ? (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!readyForFinal || isRunning}
                          onClick={() => runFinalLoad(summary.entityType)}
                        >
                          <PlayCircle className={isRunning ? "size-3.5 animate-spin" : "size-3.5"} />
                          {final ? "Re-run final load" : "Run final load"}
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle>Cutover sign-off</CardTitle>
          <CardDescription>
            {anyOpenExceptions
              ? "Blocked — every entity must close its exceptions before cutover sign-off."
              : allFinalRunsDone
                ? "All entities have a completed final load. Sign-off may be recorded."
                : "Awaiting a completed final load for every entity."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {signOff ? (
            <div className="flex items-center gap-3 rounded-md border border-border px-4 py-3">
              <CheckCircle2 className="size-5 shrink-0 text-badge-approve-foreground" />
              <div>
                <p className="text-sm font-medium">Cutover accepted by {signOff.signedBy}</p>
                <p className="text-xs text-muted-foreground">{formatTimestamp(signOff.signedAt)}</p>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={ClipboardCheck}
              title="No sign-off recorded yet"
              description="Sign-off evidence is retained for audit once every entity has reconciled and completed its final load."
              action={
                canAct ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!allFinalRunsDone || anyOpenExceptions || isSigningOff}
                    onClick={recordSignOff}
                  >
                    <ClipboardCheck className={isSigningOff ? "size-3.5 animate-spin" : "size-3.5"} />
                    Record sign-off
                  </Button>
                ) : undefined
              }
            />
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
