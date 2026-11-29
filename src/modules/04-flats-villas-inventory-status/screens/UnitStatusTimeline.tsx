import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge, type badgeVariants } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

import { unitsGateway, UNIT_MANUAL_TRANSITIONS } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { attemptsGateway } from "@/modules/08-online-payment-management/mocks/gateway";
import {
  allotmentGateway,
  possessionGateway,
  registrationGateway,
  saleDeedGateway,
} from "@/modules/09-allotment-sale-deed-registration-possession/mocks/gateway";
import { cancellationsGateway, refundCasesGateway, releaseCasesGateway } from "@/modules/10-cancellation-refund-auto-cancellation/mocks/gateway";
import type { UnitStatus } from "@/domain/types";
import type { VariantProps } from "class-variance-authority";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

const STATUS_LABEL: Record<UnitStatus, string> = {
  draft: "Draft",
  available: "Available",
  booked: "Booked",
  "payment-in-progress": "Payment In Progress",
  allotted: "Allotted",
  registered: "Registered",
  possessed: "Possessed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const STATUS_BADGE: Record<UnitStatus, BadgeVariant> = {
  draft: "outline",
  available: "create",
  booked: "approve",
  "payment-in-progress": "approve",
  allotted: "secondary",
  registered: "default",
  possessed: "full",
  cancelled: "destructive",
  refunded: "outline",
};

interface LifecycleEvent {
  id: string;
  title: string;
  /** F04-004's "triggering event source" — which module/process produced this transition. */
  source: string;
  actor?: string;
  remarks?: string;
  at: string;
}

function detailPath(unitId: string): string {
  return `/console/units/${unitId}`;
}

/**
 * F04-004 — Unit Status Timeline: a read-only, chronological merge of every
 * business event that has moved this unit through its lifecycle, sourced
 * live from each owning module's own records (Booking/Payment/Allotment/
 * Sale Deed/Registration/Possession/Cancellation/Refund/Release) rather than
 * a duplicated log — plus this unit's own manual-override audit trail
 * (`Unit.statusOverrides`), capped with the current status and the
 * permitted manual transitions from here ("direct overrides are
 * controlled" — Business Rule).
 */
export function UnitStatusTimeline() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("04");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const canOverride = badge === "F";

  const [targetStatus, setTargetStatus] = useState<UnitStatus | "">("");
  const [remarks, setRemarks] = useState("");

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId && canView,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  const { data: bookingRows } = useQuery({
    queryKey: ["bookings", "list"],
    queryFn: bookingsGateway.list,
    enabled: canView,
  });
  const { data: attempts } = useQuery({
    queryKey: ["paymentAttempts", "list"],
    queryFn: attemptsGateway.list,
    enabled: canView,
  });
  const { data: cancellations } = useQuery({
    queryKey: ["cancellationRequests", "list"],
    queryFn: cancellationsGateway.list,
    enabled: canView,
  });
  const { data: refundCases } = useQuery({
    queryKey: ["refundCases", "list"],
    queryFn: refundCasesGateway.list,
    enabled: canView,
  });
  const { data: releaseQueue } = useQuery({
    queryKey: ["releaseCases", "queue"],
    queryFn: releaseCasesGateway.listQueue,
    enabled: canView,
  });

  // The unit's most recent booking — the one whose downstream payment/
  // allotment/deed/registration/possession/cancellation records this
  // timeline traces (a unit is expected to hold at most one active booking
  // at a time, per F04-001's uniqueness rule).
  const bookingRow = useMemo(
    () =>
      bookingRows
        ?.filter((row) => row.booking.unitId === unitId)
        .sort((a, b) => b.booking.bookingDate.localeCompare(a.booking.bookingDate))[0],
    [bookingRows, unitId],
  );
  const bookingId = bookingRow?.booking.id;

  const { data: allotmentHistory } = useQuery({
    queryKey: ["allotmentHistory", bookingId],
    queryFn: () => allotmentGateway.getHistory(bookingId!),
    enabled: !!bookingId,
  });
  const { data: saleDeedCase } = useQuery({
    queryKey: ["saleDeedCase", bookingId],
    queryFn: () => saleDeedGateway.getCase(bookingId!),
    enabled: !!bookingId,
  });
  const { data: registrationCase } = useQuery({
    queryKey: ["registrationCase", bookingId],
    queryFn: () => registrationGateway.getCase(bookingId!),
    enabled: !!bookingId,
  });
  const { data: possessionCase } = useQuery({
    queryKey: ["possessionCase", bookingId],
    queryFn: () => possessionGateway.getCase(bookingId!),
    enabled: !!bookingId,
  });

  const transitionMutation = useMutation({
    mutationFn: (input: { to: UnitStatus; remarks: string }) =>
      unitsGateway.transitionStatus(unitId!, input.to, identity.label, input.remarks),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["units"] });
      toast.success("Unit status updated");
      setTargetStatus("");
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const steps = useMemo<TimelineStep[]>(() => {
    if (!unit) return [];
    const events: LifecycleEvent[] = [
      { id: `${unit.id}-listed`, title: "Unit listed in register", source: "Unit Register (F04-001)", at: unit.listedDate },
    ];

    if (bookingRow) {
      events.push({
        id: bookingRow.booking.id,
        title: "Booking confirmed",
        source: "Booking (Module 07)",
        remarks: bookingRow.booking.id,
        at: bookingRow.booking.bookingDate,
      });
    }

    for (const row of attempts ?? []) {
      if (row.attempt.bookingId !== bookingId || row.attempt.status !== "success") continue;
      events.push({
        id: row.attempt.id,
        title: "Payment settled",
        source: "Payment (Module 08)",
        remarks: `${row.attempt.method} · ${row.attempt.gatewayRef ?? row.attempt.id}`,
        at: row.attempt.settledAt ?? row.attempt.initiatedAt,
      });
    }

    for (const letter of allotmentHistory ?? []) {
      events.push({
        id: letter.id,
        title: letter.status === "reissued" ? "Allotment letter reissued" : "Allotment letter issued",
        source: "Allotment (Module 09)",
        actor: letter.issuedBy,
        remarks: letter.reissueReason,
        at: letter.issuedAt,
      });
    }

    const deedApproved = saleDeedCase?.deed?.approvalHistory.find((entry) => entry.action === "approved");
    if (deedApproved) {
      events.push({
        id: deedApproved.id,
        title: "Sale deed approved",
        source: "Sale Deed (Module 09)",
        actor: deedApproved.actor,
        remarks: deedApproved.remarks,
        at: deedApproved.at,
      });
    }

    if (registrationCase?.record?.completedAt) {
      events.push({
        id: `${registrationCase.record.id}-completed`,
        title: "Registration completed",
        source: "Registration (Module 09)",
        remarks: registrationCase.record.registrationNumber,
        at: registrationCase.record.completedAt,
      });
    }

    if (possessionCase?.record?.completedAt) {
      events.push({
        id: `${possessionCase.record.id}-completed`,
        title: "Possession handed over",
        source: "Possession (Module 09)",
        remarks: possessionCase.record.possessionLetterNumber,
        at: possessionCase.record.completedAt,
      });
    }

    const cancellationRequest = cancellations?.find((request) => request.bookingId === bookingId);
    for (const entry of cancellationRequest?.history ?? []) {
      events.push({ id: entry.id, title: entry.action, source: "Cancellation (Module 10)", actor: entry.actor, remarks: entry.remarks, at: entry.at });
    }

    const refundCase = cancellationRequest
      ? refundCases?.find((refund) => refund.cancellationId === cancellationRequest.id)
      : undefined;
    for (const entry of refundCase?.history ?? []) {
      events.push({ id: entry.id, title: entry.action, source: "Refund (Module 10)", actor: entry.actor, remarks: entry.remarks, at: entry.at });
    }

    const releaseCase = cancellationRequest
      ? releaseQueue?.find((row) => row.request.id === cancellationRequest.id)?.releaseCase
      : undefined;
    for (const entry of releaseCase?.history ?? []) {
      events.push({ id: entry.id, title: entry.action, source: "Inventory Release (Module 10)", actor: entry.actor, remarks: entry.remarks, at: entry.at });
    }

    for (const override of unit.statusOverrides) {
      events.push({
        id: override.id,
        title: `Manually changed: ${STATUS_LABEL[override.from]} → ${STATUS_LABEL[override.to]}`,
        source: "Manual override",
        actor: override.actor,
        remarks: override.remarks,
        at: override.at,
      });
    }

    const historySteps: TimelineStep[] = events
      .sort((a, b) => a.at.localeCompare(b.at))
      .map((event) => ({
        id: event.id,
        title: event.title,
        description: `${event.source}${event.actor ? ` · ${event.actor}` : ""}${event.remarks ? ` — ${event.remarks}` : ""}`,
        timestamp: format(new Date(event.at), "d MMM yyyy, h:mm a"),
        status: "complete",
      }));

    historySteps.push({ id: `${unit.id}-current`, title: `Current status — ${STATUS_LABEL[unit.status]}`, status: "current" });
    return historySteps;
  }, [unit, bookingRow, bookingId, attempts, allotmentHistory, saleDeedCase, registrationCase, possessionCase, cancellations, refundCases, releaseQueue]);

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Unit Status Timeline not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (loadingUnit) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!unit) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit not found"
          description={`No unit exists with reference ${unitId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="/console/units">Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const permittedTargets = UNIT_MANUAL_TRANSITIONS[unit.status];

  return (
    <PageContainer>
      <PageHeader
        title={`Status Timeline — ${unit.unitNo}`}
        description="Lifecycle timeline, triggering event source, and permitted manual transitions — F04-004."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={detailPath(unit.id)}>
              <ArrowLeft />
              Back to Unit Detail
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Unit Summary</CardTitle>
            <Badge variant={STATUS_BADGE[unit.status]} className="capitalize">
              {STATUS_LABEL[unit.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Unit No.</dt>
            <dd className="font-medium">{unit.unitNo}</dd>
            <dt className="text-muted-foreground">Project</dt>
            <dd className="font-medium">{project?.name ?? "—"}</dd>
            <dt className="text-muted-foreground">Property Type</dt>
            <dd className="font-medium">{unit.propertyType}</dd>
            <dt className="text-muted-foreground">Booking</dt>
            <dd className="font-medium">{bookingRow?.booking.id ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Lifecycle Timeline</CardTitle>
          <CardDescription>Every business event that has moved this unit through its lifecycle, oldest first.</CardDescription>
        </CardHeader>
        <CardContent>
          <Timeline steps={steps} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Manual Status Override</CardTitle>
          <CardDescription>Permitted manual transitions from the current status — a reason is required.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {!canOverride ? (
            <p className="text-sm text-muted-foreground">Only an authorised officer (Engineering Section) can override unit status.</p>
          ) : permittedTargets.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No manual transition is permitted from "{STATUS_LABEL[unit.status]}" — this is a terminal status.
            </p>
          ) : (
            <>
              <Select value={targetStatus} onValueChange={(value) => setTargetStatus(value as UnitStatus)}>
                <SelectTrigger className="w-full sm:w-64" aria-label="New status">
                  <SelectValue placeholder="Select new status" />
                </SelectTrigger>
                <SelectContent>
                  {permittedTargets.map((status) => (
                    <SelectItem key={status} value={status}>
                      {STATUS_LABEL[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Reason for this override (required)…"
                rows={3}
              />
            </>
          )}
        </CardContent>
        {canOverride && permittedTargets.length > 0 ? (
          <CardFooter className="border-t border-border pt-4">
            <Button
              size="sm"
              disabled={!targetStatus || !remarks.trim() || transitionMutation.isPending}
              onClick={() => transitionMutation.mutate({ to: targetStatus as UnitStatus, remarks })}
            >
              Apply Override
            </Button>
          </CardFooter>
        ) : null}
      </Card>
    </PageContainer>
  );
}
