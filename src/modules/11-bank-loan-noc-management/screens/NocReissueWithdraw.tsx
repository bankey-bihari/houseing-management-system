import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Ban, FileQuestion, RefreshCw, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { nocRequestsGateway } from "../mocks/gateway";
import type { NocRequest } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const STATUS_LABEL: Record<NocRequest["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "scrutiny-pending": "Scrutiny Pending",
  "under-approval": "Under Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
  issued: "Issued",
  reissued: "Reissued",
  withdrawn: "Withdrawn",
};

const STATUS_BADGE: Record<NocRequest["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "scrutiny-pending": "approve",
  "under-approval": "approve",
  approved: "create",
  rejected: "destructive",
  "sent-back": "destructive",
  "on-hold": "outline",
  issued: "create",
  reissued: "create",
  withdrawn: "destructive",
};

type DialogKind = "reissue" | "withdraw";

const DIALOG_META: Record<DialogKind, { title: string; description: string; confirmLabel: string }> = {
  reissue: {
    title: "Reissue NOC Letter",
    description:
      "The current copy is superseded by a newly numbered one. The prior issuance record is preserved. A reason is required.",
    confirmLabel: "Reissue",
  },
  withdraw: {
    title: "Withdraw NOC Letter",
    description:
      "The case moves to Withdrawn and its issued copy can no longer be downloaded as active. This cannot be undone. A reason is required.",
    confirmLabel: "Withdraw",
  },
};

/**
 * F11-004 screen 6 — NOC Reissue/Withdraw: reissue request + reason, or
 * withdrawal action, with superseded-copy marking and the full case history.
 * Sits at `cases/:caseId/reissue`, reachable once a case has at least one
 * issuance (status "issued" or "reissued").
 */
export function NocReissueWithdraw() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("11");

  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [reason, setReason] = useState("");

  const canViewAtAll = identity.kind !== "citizen" && badge !== "—";

  const { data: request, isLoading: loadingRequest } = useQuery({
    queryKey: ["nocRequests", caseId],
    queryFn: () => nocRequestsGateway.get(caseId!),
    enabled: !!caseId && canViewAtAll,
  });
  const { data: citizen } = useQuery({
    queryKey: ["citizens", request?.citizenId],
    queryFn: () => citizensGateway.get(request!.citizenId),
    enabled: !!request,
  });
  const { data: bookingRecord, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", request?.bookingId],
    queryFn: () => bookingsGateway.get(request!.bookingId),
    enabled: !!request,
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

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["nocRequests"] });

  const reissueMutation = useMutation({
    mutationFn: () => nocRequestsGateway.reissue(request!.id, identity.label, reason),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} reissued`);
      setDialog(null);
      setReason("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const withdrawMutation = useMutation({
    mutationFn: () => nocRequestsGateway.withdraw(request!.id, identity.label, reason),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} withdrawn`);
      setDialog(null);
      setReason("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canViewAtAll) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Reissue/Withdraw not available"
          description="This identity has no access to Module 11 — switch to the Housing/Estate Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequest || (!!request && loadingBooking);

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!request) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Case not found"
          description={`No NOC case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Cases</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const isNocDesk = badge === "F";
  const issuances = [...(request.issuances ?? [])].sort((a, b) => b.version - a.version);
  const currentIssuance = issuances[0];
  const eligibleSourceStatus = request.status === "issued" || request.status === "reissued";
  const canAct = isNocDesk && eligibleSourceStatus;
  const reissueCount = Math.max(issuances.length - 1, 0);
  const confirmDisabled = !dialog || !reason.trim() || reissueMutation.isPending || withdrawMutation.isPending;

  function openDialog(kind: DialogKind) {
    setReason("");
    setDialog(kind);
  }

  function confirmDialog() {
    if (dialog === "reissue") reissueMutation.mutate();
    else if (dialog === "withdraw") withdrawMutation.mutate();
  }

  const timelineSteps: TimelineStep[] = request.history.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
    timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
    status: "complete",
  }));

  const propertyLabel = `${unit?.unitNo ?? bookingRecord?.booking.unitId ?? "—"}${project ? ` — ${project.name}` : ""}`;

  return (
    <PageContainer>
      <PageHeader
        title={`NOC Reissue / Withdraw — ${request.id}`}
        description="Reissue request and reason, or withdrawal, with superseded-copy marking — F11-004."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="../..">
              <ArrowLeft />
              Back to Cases
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Case Summary</CardTitle>
            <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{citizen?.name ?? request.citizenId}</dd>
            <dt className="text-muted-foreground">Property</dt>
            <dd className="font-medium">{propertyLabel}</dd>
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-medium">{request.bankName}</dd>
            <dt className="text-muted-foreground">Loan Reference</dt>
            <dd className="font-medium">{request.loanRef ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      {!currentIssuance ? (
        <EmptyState
          icon={FileQuestion}
          title="No NOC has been issued yet"
          description="Reissue and withdrawal are only available once this case has an issued copy — issue the NOC first."
          action={
            <Button asChild variant="outline">
              <Link to="../issue">Go to Issuance</Link>
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>1. Current Valid Copy</CardTitle>
              <CardDescription>
                NOC No. {currentIssuance.nocNumber} — Version {currentIssuance.version}, issued{" "}
                {format(new Date(currentIssuance.issuedAt), "d MMM yyyy, h:mm a")} by {currentIssuance.issuedBy}.
                {reissueCount > 0 ? ` Reissued ${reissueCount} time${reissueCount === 1 ? "" : "s"} so far.` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canAct ? (
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason for reissue or withdrawal (required to open either action)…"
                  rows={3}
                />
              ) : eligibleSourceStatus ? (
                <p className="text-sm text-muted-foreground">Only the Housing/Estate Officer (NOC Desk) can reissue or withdraw this case.</p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {request.status === "withdrawn"
                    ? "This NOC has already been withdrawn."
                    : "This case is not currently eligible for reissue or withdrawal."}
                </p>
              )}
            </CardContent>
            {canAct ? (
              <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
                <Button size="sm" variant="outline" onClick={() => openDialog("reissue")}>
                  <RefreshCw className="size-4" />
                  Reissue
                </Button>
                <Button size="sm" variant="destructive" onClick={() => openDialog("withdraw")}>
                  <Ban className="size-4" />
                  Withdraw
                </Button>
              </CardFooter>
            ) : null}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Issuance History</CardTitle>
              <CardDescription>Every numbered copy issued against this case — only the highest version is current.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>NOC No.</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Issued By</TableHead>
                    <TableHead>Issued At</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issuances.map((issuance, index) => (
                    <TableRow key={issuance.id}>
                      <TableCell className="font-medium">{issuance.nocNumber}</TableCell>
                      <TableCell>{issuance.version}</TableCell>
                      <TableCell>{issuance.issuedBy}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(issuance.issuedAt), "d MMM yyyy, h:mm a")}
                      </TableCell>
                      <TableCell>
                        {index === 0 ? (
                          <Badge variant={request.status === "withdrawn" ? "destructive" : "create"}>
                            {request.status === "withdrawn" ? "Withdrawn" : "Current"}
                          </Badge>
                        ) : (
                          <Badge variant="outline">Superseded</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardHeader>
          <CardTitle>3. Case History</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline steps={timelineSteps} />
        </CardContent>
      </Card>

      <Dialog open={dialog !== null} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          {dialog ? (
            <>
              <DialogHeader>
                <DialogTitle>{DIALOG_META[dialog].title}</DialogTitle>
                <DialogDescription>{DIALOG_META[dialog].description}</DialogDescription>
              </DialogHeader>
              <Textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason (required)…"
                rows={3}
              />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  variant={dialog === "withdraw" ? "destructive" : "default"}
                  disabled={confirmDisabled}
                  onClick={confirmDialog}
                >
                  {DIALOG_META[dialog].confirmLabel}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
