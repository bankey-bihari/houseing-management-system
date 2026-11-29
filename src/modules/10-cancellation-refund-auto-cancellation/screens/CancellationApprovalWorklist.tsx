import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ClipboardCheck, PauseCircle, ShieldOff, Undo2, UserCog, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { pendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { cancellationsGateway } from "../mocks/gateway";
import type { CancellationRequest } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const WORKLIST_STATUSES: CancellationRequest["status"][] = ["submitted", "under-review", "under-approval"];
const OFFICER_STATUSES: CancellationRequest["status"][] = ["submitted", "under-review"];

const STATUS_LABEL: Record<CancellationRequest["status"], string> = {
  submitted: "Submitted",
  "under-review": "Under Review",
  "under-approval": "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
};

const STATUS_BADGE: Record<CancellationRequest["status"], BadgeVariant> = {
  submitted: "approve",
  "under-review": "approve",
  "under-approval": "approve",
  approved: "create",
  rejected: "destructive",
  "sent-back": "destructive",
  "on-hold": "outline",
};

/**
 * F10-001 screen 2 — Cancellation Approval Worklist: one screen combining
 * the Housing/Estate Officer's review/clarification stage (status submitted
 * / under-review) and the Approver's decision stage (status under-approval),
 * per screens.md's single "Approval" screen entry for this feature (unlike
 * Module 11's NOC worklist, which splits List + Detail into two screens).
 * Row detail expands inline rather than routing to a separate screen.
 */
export function CancellationApprovalWorklist() {
  const { identity, isApproverFor, toggleApprover } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("10");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const isActingApprover = isApproverFor("10");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");

  const { data: allRequests, isLoading: loadingRequests } = useQuery({
    queryKey: ["cancellationRequests", "worklist"],
    queryFn: cancellationsGateway.list,
    enabled: canView,
  });
  const { data: bookingRows, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "register"],
    queryFn: bookingsGateway.list,
    enabled: canView,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
    enabled: canView,
  });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list, enabled: canView });
  const { data: citizens } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list, enabled: canView });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["cancellationRequests"] });

  const reviewMutation = useMutation({
    mutationFn: (input: { id: string; outcome: "route-for-approval" | "send-back" | "hold" }) =>
      cancellationsGateway.review(input.id, identity.label, { outcome: input.outcome, remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setExpandedId(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const decideMutation = useMutation({
    mutationFn: (input: { id: string; outcome: "approve" | "reject" | "send-back" | "hold" }) =>
      cancellationsGateway.decide(input.id, identity.label, input.outcome, remarks.trim() || undefined),
    onSuccess: (updated) => {
      invalidate();
      // Approving also creates a refund case (F10-002) behind the scenes.
      queryClient.invalidateQueries({ queryKey: ["refundCases"] });
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setExpandedId(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Cancellation Approval Worklist not available"
          description="This identity has no review/approval access to Module 10 — switch to the Housing/Estate Officer or an approver identity to view the worklist."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequests || loadingBookings || loadingUnits;

  if (isLoading || !allRequests || !bookingRows || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const requests = allRequests
    .filter((r) => WORKLIST_STATUSES.includes(r.status))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const pendingReviewCount = requests.filter((r) => OFFICER_STATUSES.includes(r.status)).length;
  const pendingApprovalCount = requests.filter((r) => r.status === "under-approval").length;

  const bookingById = new Map(bookingRows.map((row) => [row.booking.id, row]));
  const citizenById = new Map((citizens ?? []).map((c) => [c.id, c]));

  function propertyLabel(bookingId: string) {
    const row = bookingById.get(bookingId);
    if (!row) return bookingId;
    const unit = units!.find((u) => u.id === row.booking.unitId);
    const project = unit ? projects?.find((p) => p.id === unit.projectId) : undefined;
    return `${unit?.unitNo ?? row.booking.unitId}${project ? ` — ${project.name}` : ""}`;
  }

  function toggleExpanded(request: CancellationRequest) {
    if (expandedId === request.id) {
      setExpandedId(null);
      setRemarks("");
      return;
    }
    setExpandedId(request.id);
    setRemarks("");
  }

  const busy = reviewMutation.isPending || decideMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Cancellation Approval Worklist"
        description="Officer review/clarification and configured approval for voluntary cancellation requests — F10-001."
        actions={
          <Button
            type="button"
            variant={isActingApprover ? "secondary" : "outline"}
            size="sm"
            onClick={() => toggleApprover("10")}
          >
            <UserCog className="size-4" />
            {isActingApprover ? "Acting as Approver" : "Act as Approver"}
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Review</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pendingReviewCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pendingApprovalCount}</p>
          </CardContent>
        </Card>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nothing pending"
          description="No cancellation request is currently awaiting officer review or approval."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cancellation Ref</TableHead>
              <TableHead>Citizen</TableHead>
              <TableHead>Booking / Property</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Pending Age</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((request) => {
              const citizen = citizenById.get(request.citizenId);
              const ageDays = pendingAgeDays(request.updatedAt);
              const isExpanded = expandedId === request.id;

              const canActOfficer = identity.kind === "housingEstateOfficer" && OFFICER_STATUSES.includes(request.status);
              const canActApprover = isActingApprover && request.status === "under-approval";
              const isAdverse = remarks.trim().length === 0;

              const timelineSteps: TimelineStep[] = request.history.map((entry) => ({
                id: entry.id,
                title: entry.action,
                description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
                timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
                status: "complete",
              }));
              timelineSteps.push({ id: `${request.id}-current`, title: STATUS_LABEL[request.status], status: "current" });

              return (
                <Fragment key={request.id}>
                  <TableRow>
                    <TableCell className="font-medium">{request.id}</TableCell>
                    <TableCell>{citizen?.name ?? request.citizenId}</TableCell>
                    <TableCell className="text-muted-foreground">{propertyLabel(request.bookingId)}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1">
                        {ageDays >= 7 ? <AlertTriangle className="size-3.5 text-destructive" /> : null}
                        {ageDays} {ageDays === 1 ? "day" : "days"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => toggleExpanded(request)}>
                        {isExpanded ? "Close" : "Review"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow>
                      <TableCell colSpan={6} className="bg-muted/30">
                        <div className="flex flex-col gap-4 py-2">
                          <div>
                            <p className="text-sm font-medium">Citizen's Reason</p>
                            <p className="text-sm text-muted-foreground">{request.reason}</p>
                          </div>

                          {request.documents.length > 0 ? (
                            <div>
                              <p className="text-sm font-medium">Supporting Documents</p>
                              <ul className="text-sm text-muted-foreground">
                                {request.documents.map((doc) => (
                                  <li key={doc.id}>{doc.name}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          <div>
                            <p className="mb-2 text-sm font-medium">Decision Timeline</p>
                            <Timeline steps={timelineSteps} />
                          </div>

                          {canActOfficer || canActApprover ? (
                            <div className="flex flex-col gap-3 border-t border-border pt-3">
                              <Textarea
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Remarks (required to send back, hold, or reject; optional otherwise)…"
                                rows={3}
                              />
                              <div className="flex flex-wrap gap-2">
                                {canActOfficer ? (
                                  <>
                                    <Button
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => reviewMutation.mutate({ id: request.id, outcome: "route-for-approval" })}
                                    >
                                      <CheckCircle2 className="size-4" />
                                      Route for Approval
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || isAdverse}
                                      onClick={() => reviewMutation.mutate({ id: request.id, outcome: "send-back" })}
                                    >
                                      <Undo2 className="size-4" />
                                      Send Back for Clarification
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || isAdverse}
                                      onClick={() => reviewMutation.mutate({ id: request.id, outcome: "hold" })}
                                    >
                                      <PauseCircle className="size-4" />
                                      Put On Hold
                                    </Button>
                                  </>
                                ) : null}
                                {canActApprover ? (
                                  <>
                                    <Button
                                      size="sm"
                                      disabled={busy}
                                      onClick={() => decideMutation.mutate({ id: request.id, outcome: "approve" })}
                                    >
                                      <CheckCircle2 className="size-4" />
                                      Approve
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || isAdverse}
                                      onClick={() => decideMutation.mutate({ id: request.id, outcome: "reject" })}
                                    >
                                      <XCircle className="size-4" />
                                      Reject
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || isAdverse}
                                      onClick={() => decideMutation.mutate({ id: request.id, outcome: "send-back" })}
                                    >
                                      <Undo2 className="size-4" />
                                      Send Back for Clarification
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={busy || isAdverse}
                                      onClick={() => decideMutation.mutate({ id: request.id, outcome: "hold" })}
                                    >
                                      <PauseCircle className="size-4" />
                                      Put On Hold
                                    </Button>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          ) : (
                            <p className="border-t border-border pt-3 text-sm text-muted-foreground">
                              {OFFICER_STATUSES.includes(request.status)
                                ? "Only the Housing/Estate Officer can act on this request."
                                : "Toggle “Act as Approver” above to decide this request."}
                            </p>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
