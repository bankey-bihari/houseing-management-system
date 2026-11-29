import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ChevronDown, ChevronUp, PlugZap, RotateCw, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { useCanAct, usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  CONNECTORS,
  RECONCILIATION_EXCEPTIONS,
  type ReconciliationEvidenceEntry,
  type ReconciliationExceptionStatus,
} from "../mocks/fixtures";

type BadgeVariant = "outline" | "destructive";

const STATUS_LABEL: Record<ReconciliationExceptionStatus, string> = {
  unmatched: "Unmatched",
  failed: "Failed",
};
const STATUS_BADGE: Record<ReconciliationExceptionStatus, BadgeVariant> = {
  unmatched: "outline",
  failed: "destructive",
};

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * F13-002 — Integration Authentication, Callback & Reconciliation.
 * Callback correlation to the originating request, status-inquiry/retry
 * coordination, and the exception evidence trail behind each unmatched or
 * failed callback.
 */
export function ReconciliationExceptions() {
  const badge = usePermission("13");
  const canAct = useCanAct("13", ["F"]);
  const { identity } = useIdentity();

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [evidenceById, setEvidenceById] = useState<Record<string, ReconciliationEvidenceEntry[]>>({});

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No API Integration Hub access"
          description="Reconciliation exceptions are only available to Super Administrator, with read-only oversight for Auditor."
        />
      </PageContainer>
    );
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function appendEvidence(exceptionId: string, entry: ReconciliationEvidenceEntry) {
    setEvidenceById((prev) => ({
      ...prev,
      [exceptionId]: [...(prev[exceptionId] ?? []), entry],
    }));
  }

  function handleRetry(exceptionId: string) {
    appendEvidence(exceptionId, {
      id: `${exceptionId}-retry-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: identity.label,
      action: "Retry / status inquiry",
      note: "Status re-checked with the connector; outcome unchanged, no domain event re-posted.",
    });
    toast.success(`Status inquiry retried for ${exceptionId}`);
  }

  function handleReview(exceptionId: string) {
    appendEvidence(exceptionId, {
      id: `${exceptionId}-review-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor: identity.label,
      action: "Reconciliation reviewed and closed",
    });
    setClosed((prev) => new Set(prev).add(exceptionId));
    toast.success(`${exceptionId} marked reviewed`);
  }

  const openExceptions = RECONCILIATION_EXCEPTIONS.filter((e) => !closed.has(e.id));

  return (
    <PageContainer>
      <PageHeader
        title="Reconciliation Exceptions"
        description="Unmatched and failed connector callbacks — correlation to originating request, retry coordination, and evidence trail — F13-002."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="..">
              <ArrowLeft className="size-4" />
              Back to Connector Hub
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Exception Worklist</CardTitle>
        </CardHeader>
        <CardContent>
          {openExceptions.length === 0 ? (
            <EmptyState
              icon={PlugZap}
              title="No open exceptions"
              description="All unmatched and failed callbacks have been reviewed."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Connector</TableHead>
                  <TableHead>Correlation Ref</TableHead>
                  <TableHead>Originating Request</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Occurred</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead />
                  {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {openExceptions.map((exception) => {
                  const connector = CONNECTORS.find((c) => c.id === exception.connectorId);
                  const isExpanded = expanded.has(exception.id);
                  const trail = [...exception.evidence, ...(evidenceById[exception.id] ?? [])];
                  const steps: TimelineStep[] = trail.map((entry, index) => ({
                    id: entry.id,
                    title: entry.action,
                    description: entry.note ? `${entry.actor} — ${entry.note}` : entry.actor,
                    timestamp: formatTimestamp(entry.timestamp),
                    status: index === trail.length - 1 ? "current" : "complete",
                  }));

                  return (
                    <Fragment key={exception.id}>
                      <TableRow>
                        <TableCell className="font-medium">{connector?.name ?? exception.connectorId}</TableCell>
                        <TableCell className="font-mono text-xs">{exception.correlationRef}</TableCell>
                        <TableCell className="font-mono text-xs">{exception.originatingRequestRef}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_BADGE[exception.status]}>{STATUS_LABEL[exception.status]}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatTimestamp(exception.occurredAt)}
                        </TableCell>
                        <TableCell className="max-w-xs text-muted-foreground">{exception.detail}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => toggleExpanded(exception.id)}>
                            {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                            {isExpanded ? "Hide trail" : "Show trail"}
                          </Button>
                        </TableCell>
                        {canAct ? (
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleRetry(exception.id)}>
                                <RotateCw className="size-3.5" />
                                Retry
                              </Button>
                              <Button variant="outline" size="sm" onClick={() => handleReview(exception.id)}>
                                Review
                              </Button>
                            </div>
                          </TableCell>
                        ) : null}
                      </TableRow>
                      {isExpanded ? (
                        <TableRow>
                          <TableCell colSpan={canAct ? 8 : 7} className="bg-muted/30">
                            <Timeline steps={steps} className="py-2" />
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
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
