import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, FileQuestion, PauseCircle, PlayCircle, ShieldOff, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { eligibleRefund, pendingAgeDays } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { systemParametersGateway } from "@/modules/02-master-data-system-configuration/mocks/gateway";
import { cancellationsGateway, refundCasesGateway } from "../mocks/gateway";
import type { RefundCase } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "destructive";

const STATUS_LABEL: Record<RefundCase["status"], string> = {
  calculated: "Calculated",
  processing: "Processing",
  completed: "Completed",
  "on-hold": "On Hold",
  rejected: "Rejected",
};

const STATUS_BADGE: Record<RefundCase["status"], BadgeVariant> = {
  calculated: "approve",
  processing: "approve",
  completed: "approve",
  "on-hold": "outline",
  rejected: "destructive",
};

/** What a citizen tracking this cancellation would see for the refund, in plain language — screens.md #4's "citizen-facing status". */
const CITIZEN_STATUS_MESSAGE: Record<RefundCase["status"], string> = {
  calculated: "Your refund has been calculated and is queued for processing.",
  processing: "Your refund is being processed.",
  completed: "Your refund has been completed.",
  "on-hold": "Your refund is on hold — the Housing/Estate Office will contact you if anything further is needed.",
  rejected: "Your refund request could not be processed.",
};

/**
 * F10-002 screen 4 — Refund Calculation & Processing: deduction-% preview,
 * Accounts' authorised adjustment, the processing state machine
 * (calculated → processing → completed, with hold/reject/resume), and the
 * citizen-visible status. Actions are restricted to the Accounts Officer;
 * everyone else with Module 10 access sees the case read-only.
 */
export function RefundProcessing() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("10");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const canAct = identity.kind === "accountsOfficer";

  const [adjustmentAmount, setAdjustmentAmount] = useState("0");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [refundRefInput, setRefundRefInput] = useState("");
  const [remarks, setRemarks] = useState("");

  const { data: refundCase, isLoading: loadingRefundCase } = useQuery({
    queryKey: ["refundCases", caseId],
    queryFn: () => refundCasesGateway.get(caseId!),
    enabled: !!caseId && canView,
  });
  const { data: request } = useQuery({
    queryKey: ["cancellationRequests", refundCase?.cancellationId],
    queryFn: () => cancellationsGateway.get(refundCase!.cancellationId),
    enabled: !!refundCase,
  });
  const { data: bookingRecord, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", refundCase?.bookingId],
    queryFn: () => bookingsGateway.get(refundCase!.bookingId),
    enabled: !!refundCase,
  });
  const { data: unit } = useQuery({
    queryKey: ["units", bookingRecord?.booking.unitId],
    queryFn: () => unitsGateway.get(bookingRecord!.booking.unitId),
    enabled: !!bookingRecord,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });
  const { data: citizen } = useQuery({
    queryKey: ["citizens", request?.citizenId],
    queryFn: () => citizensGateway.get(request!.citizenId),
    enabled: !!request,
  });
  const { data: deductionParam } = useQuery({
    queryKey: ["systemParameters", "refund-deduction-percent"],
    queryFn: () => systemParametersGateway.get("refund-deduction-percent"),
    enabled: canView,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["refundCases"] });
  };

  const adjustMutation = useMutation({
    mutationFn: (input: { amount: number; reason?: string }) =>
      refundCasesGateway.recordAdjustment(refundCase!.id, identity.label, input),
    onSuccess: () => {
      invalidate();
      toast.success("Adjustment saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const advanceMutation = useMutation({
    mutationFn: (input: { outcome: "start-processing" | "complete" | "hold" | "reject" | "resume" }) =>
      refundCasesGateway.advance(refundCase!.id, identity.label, {
        outcome: input.outcome,
        refundRef: refundRefInput.trim() || undefined,
        remarks: remarks.trim() || undefined,
      }),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setRemarks("");
      setRefundRefInput("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Refund case not available"
          description="This identity has no refund-processing access to Module 10 — switch to the Accounts Officer identity."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRefundCase || (!!refundCase && loadingBooking);

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!refundCase) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Refund case not found"
          description={`No refund case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const bookingAmount = unit?.pricing.bookingAmount ?? 0;
  const deduction = bookingAmount * refundCase.deductionPercent;
  const amount = eligibleRefund(bookingAmount, refundCase.eligiblePaidAmount, refundCase.deductionPercent, refundCase.approvedAdjustments);
  const configuredPercent = deductionParam?.value;
  const percentDiffersFromConfigured = configuredPercent != null && configuredPercent !== refundCase.deductionPercent;

  const isTerminal = refundCase.status === "completed" || refundCase.status === "rejected";
  const canEditAdjustment = canAct && !isTerminal;
  const canStartProcessing = canAct && refundCase.status === "calculated";
  const canComplete = canAct && refundCase.status === "processing";
  const canHold = canAct && (refundCase.status === "calculated" || refundCase.status === "processing");
  const canReject = canAct && ["calculated", "processing", "on-hold"].includes(refundCase.status);
  const canResume = canAct && refundCase.status === "on-hold";
  const isAdverseBlocked = remarks.trim().length === 0;
  const busy = advanceMutation.isPending;

  const timelineSteps: TimelineStep[] = refundCase.history.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
    timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
    status: "complete",
  }));
  if (!isTerminal) {
    timelineSteps.push({ id: "current-status", title: STATUS_LABEL[refundCase.status], status: "current" });
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Refund Case ${refundCase.id}`}
        description="Deduction-% preview, adjustment, and processing status — F10-002."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="..">
              <ArrowLeft />
              Back to Worklist
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Case Summary</CardTitle>
            <Badge variant={STATUS_BADGE[refundCase.status]}>{STATUS_LABEL[refundCase.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Citizen</dt>
            <dd className="font-medium">{citizen?.name ?? request?.citizenId ?? "—"}</dd>
            <dt className="text-muted-foreground">Property</dt>
            <dd className="font-medium">
              {unit?.unitNo ?? refundCase.bookingId}
              {project ? ` — ${project.name}` : ""}
            </dd>
            <dt className="text-muted-foreground">Cancellation Ref</dt>
            <dd className="font-medium">{refundCase.cancellationId}</dd>
            <dt className="text-muted-foreground">Pending Age</dt>
            <dd className="font-medium">{pendingAgeDays(refundCase.updatedAt)} days</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>1. Deduction-% Preview</CardTitle>
          <CardDescription>Calculation snapshot from when this case was created.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Booking Amount</dt>
            <dd className="font-medium">{formatRupees(bookingAmount)}</dd>
            <dt className="text-muted-foreground">Eligible Paid Amount</dt>
            <dd className="font-medium">{formatRupees(refundCase.eligiblePaidAmount)}</dd>
            <dt className="text-muted-foreground">Deduction ({Math.round(refundCase.deductionPercent * 100)}%)</dt>
            <dd className="font-medium">− {formatRupees(deduction)}</dd>
            <dt className="text-muted-foreground">Approved Adjustments</dt>
            <dd className="font-medium">− {formatRupees(refundCase.approvedAdjustments)}</dd>
          </dl>
          {percentDiffersFromConfigured ? (
            <Alert>
              <AlertTitle>Configured rate has since changed</AlertTitle>
              <AlertDescription>
                This case was calculated at {Math.round(refundCase.deductionPercent * 100)}%. Module 02's current
                configured rate is {Math.round(configuredPercent! * 100)}% — this case's own rate is unaffected
                (Business Rule: changes apply prospectively).
              </AlertDescription>
            </Alert>
          ) : null}
          {refundCase.adjustmentReason ? (
            <p className="text-sm text-muted-foreground">Adjustment reason: {refundCase.adjustmentReason}</p>
          ) : null}
          <div className="flex items-center justify-between border-t border-border pt-3">
            <p className="text-sm font-medium">Eligible Refund</p>
            <p className="text-lg font-semibold">{formatRupees(amount)}</p>
          </div>
        </CardContent>
        {canEditAdjustment ? (
          <CardFooter className="flex flex-col gap-3 border-t border-border pt-4">
            <div className="flex w-full flex-col gap-3 sm:flex-row">
              <Input
                type="number"
                value={adjustmentAmount}
                onChange={(e) => setAdjustmentAmount(e.target.value)}
                placeholder="Adjustment amount"
                className="sm:w-48"
              />
              <Input
                value={adjustmentReason}
                onChange={(e) => setAdjustmentReason(e.target.value)}
                placeholder="Reason (required for a non-zero adjustment)"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={adjustMutation.isPending}
              onClick={() =>
                adjustMutation.mutate({ amount: Number(adjustmentAmount) || 0, reason: adjustmentReason.trim() || undefined })
              }
            >
              Save Adjustment
            </Button>
          </CardFooter>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>2. Processing Status</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {canAct && !isTerminal ? (
            <>
              {canComplete ? (
                <Input
                  value={refundRefInput}
                  onChange={(e) => setRefundRefInput(e.target.value)}
                  placeholder="Refund reference (required to mark completed)"
                />
              ) : null}
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks (required to hold or reject; optional otherwise)…"
                rows={3}
              />
            </>
          ) : isTerminal ? (
            <p className="text-sm text-muted-foreground">
              This refund case is closed.
              {refundCase.refundRef ? ` Reference ${refundCase.refundRef}.` : ""}
              {refundCase.completedAt ? ` Completed ${format(new Date(refundCase.completedAt), "d MMM yyyy")}.` : ""}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Only the Accounts Officer can act on this refund case.</p>
          )}
        </CardContent>
        {canAct && !isTerminal ? (
          <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
            {canStartProcessing ? (
              <Button size="sm" disabled={busy} onClick={() => advanceMutation.mutate({ outcome: "start-processing" })}>
                <PlayCircle className="size-4" />
                Start Processing
              </Button>
            ) : null}
            {canComplete ? (
              <Button
                size="sm"
                disabled={busy || !refundRefInput.trim()}
                onClick={() => advanceMutation.mutate({ outcome: "complete" })}
              >
                <CheckCircle2 className="size-4" />
                Mark Completed
              </Button>
            ) : null}
            {canResume ? (
              <Button size="sm" onClick={() => advanceMutation.mutate({ outcome: "resume" })} disabled={busy}>
                <PlayCircle className="size-4" />
                Resume Processing
              </Button>
            ) : null}
            {canHold ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy || isAdverseBlocked}
                onClick={() => advanceMutation.mutate({ outcome: "hold" })}
              >
                <PauseCircle className="size-4" />
                Put On Hold
              </Button>
            ) : null}
            {canReject ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy || isAdverseBlocked}
                onClick={() => advanceMutation.mutate({ outcome: "reject" })}
              >
                <XCircle className="size-4" />
                Reject
              </Button>
            ) : null}
          </CardFooter>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Citizen-Visible Status</CardTitle>
          <CardDescription>What the citizen sees while tracking this cancellation's refund.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Badge variant={STATUS_BADGE[refundCase.status]}>{STATUS_LABEL[refundCase.status]}</Badge>
            <p className="text-sm text-muted-foreground">{CITIZEN_STATUS_MESSAGE[refundCase.status]}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. History</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline steps={timelineSteps} />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
