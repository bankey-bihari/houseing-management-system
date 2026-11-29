import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, FileQuestion, PauseCircle, ShieldOff, Undo2, UserCog, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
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
import type { NocRequest, NocScrutinyChecklistItem } from "@/domain/types";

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

type DialogKind = "scrutiny-send-back" | "scrutiny-hold" | "reject" | "approve-send-back" | "approve-hold" | "delegate" | "reassign";

const DIALOG_META: Record<DialogKind, { title: string; description: string; confirmLabel: string }> = {
  "scrutiny-send-back": {
    title: "Send Back for Clarification",
    description: "The case returns to the requester for clarification before scrutiny can complete. Remarks are required.",
    confirmLabel: "Send Back",
  },
  "scrutiny-hold": {
    title: "Put On Hold",
    description: "The case is paused pending further input. Remarks are required.",
    confirmLabel: "Put On Hold",
  },
  reject: {
    title: "Reject NOC Request",
    description: "This is a final decision — a rejected case cannot proceed to letter issuance. Remarks are required.",
    confirmLabel: "Reject",
  },
  "approve-send-back": {
    title: "Send Back for Clarification",
    description: "The case returns for clarification before an approval decision is made. Remarks are required.",
    confirmLabel: "Send Back",
  },
  "approve-hold": {
    title: "Put On Hold",
    description: "The case is paused pending further input. Remarks are required.",
    confirmLabel: "Put On Hold",
  },
  delegate: {
    title: "Delegate to Another Level",
    description: "Route this case to a different configured approval level.",
    confirmLabel: "Delegate",
  },
  reassign: {
    title: "Reassign Approver",
    description: "Route this case to a different named approver at the same level.",
    confirmLabel: "Reassign",
  },
};

const NON_ADVERSE_DIALOG_KINDS: DialogKind[] = ["delegate", "reassign"];

/**
 * F11-002 screen 4 — NOC Scrutiny & Approval Detail: NOC Desk's scrutiny
 * checklist (stage 1, status Scrutiny Pending) and the Approver's decision —
 * Approve/Reject/Send Back (Clarify)/Hold/Delegate/Reassign (stage 2, status
 * Under Approval) — plus the case's full decision timeline. Both stages live
 * on one screen since screens.md defines a single "Scrutiny & Approval
 * Detail" screen, not two.
 *
 * "Approver" is deliberately not a 10th selectable identity (matrix §1/§6:
 * "Approver is not a fixed Post — it's a capability mapped to one or more
 * Posts per module, per approval level... toggleable on top of any internal
 * Post"). `isApproverFor`/`toggleApprover` (IdentityProvider) already model
 * this but had no consumer anywhere in the app — this screen is the first
 * real one, matching a case's `assignedApproverLevel` against the acting
 * identity's own approver assignment for that level.
 */
export function NocScrutinyDetail() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity, toggleApprover } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("11");

  const [checklist, setChecklist] = useState<NocScrutinyChecklistItem[]>([]);
  const [scrutinyRemarks, setScrutinyRemarks] = useState("");
  const [approverRemarks, setApproverRemarks] = useState("");
  const [approverLevelChoice, setApproverLevelChoice] = useState("1");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [dialogRemarks, setDialogRemarks] = useState("");
  const [delegateLevel, setDelegateLevel] = useState("2");
  const [reassignTo, setReassignTo] = useState("");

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

  useEffect(() => {
    if (request) setChecklist(request.scrutinyChecklist);
    // Seed local checklist edits once per case load — a background refetch
    // mid-edit shouldn't clobber what the NOC Desk officer is ticking.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request?.id]);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["nocRequests"] });

  const scrutinizeMutation = useMutation({
    mutationFn: (input: { outcome: "route-for-approval" | "send-back" | "hold"; remarks?: string }) =>
      nocRequestsGateway.scrutinize(request!.id, identity.label, { checklist, ...input }),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setDialog(null);
      setDialogRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const decideMutation = useMutation({
    mutationFn: (input: { outcome: "approve" | "reject" | "send-back" | "hold"; remarks?: string }) =>
      nocRequestsGateway.decide(request!.id, identity.label, input.outcome, input.remarks),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setDialog(null);
      setDialogRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reassignMutation = useMutation({
    mutationFn: (input: { kind: "delegate" | "reassign"; level?: number; assignedTo?: string; remarks?: string }) =>
      nocRequestsGateway.reassignApprover(request!.id, identity.label, input),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} updated`);
      setDialog(null);
      setDialogRemarks("");
      setReassignTo("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canViewAtAll) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Scrutiny detail not available"
          description="This identity has no scrutiny/approval access to Module 11 — switch to the Housing/Estate Officer or an approver identity."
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
              <Link to="..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const isNocDesk = badge === "F";
  const approverEntry = identity.approverFor?.find((a) => a.moduleId === "11");
  const isConfiguredApprover = !!approverEntry && approverEntry.level === (request.assignedApproverLevel ?? 1);

  const canActScrutiny = isNocDesk && request.status === "scrutiny-pending";
  const canActApprover = request.status === "under-approval" && isConfiguredApprover;
  const allChecked = checklist.length > 0 && checklist.every((item) => item.checked);

  const isAdverseDialog = dialog !== null && !NON_ADVERSE_DIALOG_KINDS.includes(dialog);
  const confirmDisabled =
    !dialog ||
    (isAdverseDialog && !dialogRemarks.trim()) ||
    (dialog === "reassign" && !reassignTo.trim()) ||
    scrutinizeMutation.isPending ||
    decideMutation.isPending ||
    reassignMutation.isPending;

  function openDialog(kind: DialogKind, prefillRemarks: string) {
    setDialogRemarks(prefillRemarks);
    setDialog(kind);
  }

  function confirmDialog() {
    if (!dialog) return;
    switch (dialog) {
      case "scrutiny-send-back":
        scrutinizeMutation.mutate({ outcome: "send-back", remarks: dialogRemarks });
        break;
      case "scrutiny-hold":
        scrutinizeMutation.mutate({ outcome: "hold", remarks: dialogRemarks });
        break;
      case "reject":
        decideMutation.mutate({ outcome: "reject", remarks: dialogRemarks });
        break;
      case "approve-send-back":
        decideMutation.mutate({ outcome: "send-back", remarks: dialogRemarks });
        break;
      case "approve-hold":
        decideMutation.mutate({ outcome: "hold", remarks: dialogRemarks });
        break;
      case "delegate":
        reassignMutation.mutate({ kind: "delegate", level: Number(delegateLevel), remarks: dialogRemarks || undefined });
        break;
      case "reassign":
        reassignMutation.mutate({ kind: "reassign", assignedTo: reassignTo, remarks: dialogRemarks || undefined });
        break;
    }
  }

  const timelineSteps: TimelineStep[] = request.history.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
    timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
    status: "complete",
  }));
  if (!["approved", "rejected", "issued", "reissued", "withdrawn"].includes(request.status)) {
    timelineSteps.push({ id: "current-status", title: STATUS_LABEL[request.status], status: "current" });
  }

  return (
    <PageContainer>
      <PageHeader
        title={`NOC Case ${request.id}`}
        description="Scrutiny checklist, approval decision, and decision timeline — F11-002."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={approverLevelChoice} onValueChange={setApproverLevelChoice}>
              <SelectTrigger className="w-32" size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Level 1</SelectItem>
                <SelectItem value="2">Level 2</SelectItem>
                <SelectItem value="3">Level 3</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant={approverEntry ? "secondary" : "outline"}
              size="sm"
              onClick={() => toggleApprover("11", Number(approverLevelChoice))}
            >
              <UserCog className="size-4" />
              {approverEntry ? `Acting as Level ${approverEntry.level} Approver` : "Act as Approver"}
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="..">
                <ArrowLeft />
                Back to Worklist
              </Link>
            </Button>
          </div>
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
            <dd className="font-medium">
              {unit?.unitNo ?? bookingRecord?.booking.unitId ?? "—"}
              {project ? ` — ${project.name}` : ""}
            </dd>
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-medium">{request.bankName}</dd>
            <dt className="text-muted-foreground">Loan Reference</dt>
            <dd className="font-medium">{request.loanRef ?? "—"}</dd>
            <dt className="text-muted-foreground">Booking / Allotment</dt>
            <dd className="font-medium">{request.bookingId}</dd>
            <dt className="text-muted-foreground">Channel</dt>
            <dd className="font-medium">{request.channel === "officer-assisted" ? "Officer-Assisted" : "Online"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>1. Scrutiny Checklist</CardTitle>
          <CardDescription>
            NOC Desk verification against the linked booking, bank/loan particulars, and documents.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {checklist.map((item, index) => (
            <label key={item.key} className="flex items-start gap-2.5 text-sm">
              <Checkbox
                checked={item.checked}
                disabled={!canActScrutiny}
                onCheckedChange={(checked) =>
                  setChecklist((prev) => prev.map((c, i) => (i === index ? { ...c, checked: checked === true } : c)))
                }
              />
              <span>{item.label}</span>
            </label>
          ))}
          {canActScrutiny ? (
            <Textarea
              value={scrutinyRemarks}
              onChange={(e) => setScrutinyRemarks(e.target.value)}
              placeholder="Scrutiny remarks (required to send back or hold; optional to route for approval)…"
              rows={3}
            />
          ) : request.status === "scrutiny-pending" ? (
            <p className="text-sm text-muted-foreground">
              Only the NOC Desk (Housing/Estate Officer) can act on scrutiny for this case.
            </p>
          ) : null}
        </CardContent>
        {canActScrutiny ? (
          <CardFooter className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button
              size="sm"
              disabled={!allChecked || scrutinizeMutation.isPending}
              title={allChecked ? undefined : "Verify every checklist item before routing for approval."}
              onClick={() => scrutinizeMutation.mutate({ outcome: "route-for-approval", remarks: scrutinyRemarks || undefined })}
            >
              <CheckCircle2 className="size-4" />
              Route for Approval
            </Button>
            <Button size="sm" variant="outline" onClick={() => openDialog("scrutiny-send-back", scrutinyRemarks)}>
              <Undo2 className="size-4" />
              Send Back for Clarification
            </Button>
            <Button size="sm" variant="outline" onClick={() => openDialog("scrutiny-hold", scrutinyRemarks)}>
              <PauseCircle className="size-4" />
              Put On Hold
            </Button>
          </CardFooter>
        ) : null}
      </Card>

      {request.assignedApproverLevel != null ? (
        <Card>
          <CardHeader>
            <CardTitle>2. Approver Decision</CardTitle>
            <CardDescription>
              Assigned to Level {request.assignedApproverLevel}
              {request.assignedTo ? ` — ${request.assignedTo}` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {canActApprover ? (
              <Textarea
                value={approverRemarks}
                onChange={(e) => setApproverRemarks(e.target.value)}
                placeholder="Decision remarks (required to reject, send back, or hold; optional to approve)…"
                rows={3}
              />
            ) : request.status === "under-approval" ? (
              <p className="text-sm text-muted-foreground">
                Only the Level {request.assignedApproverLevel} configured approver can act on this case — toggle "Act
                as Approver" at that level above.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">This case is no longer awaiting an approval decision.</p>
            )}
          </CardContent>
          {canActApprover ? (
            <CardFooter className="flex flex-col gap-3 border-t border-border pt-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={decideMutation.isPending}
                  onClick={() => decideMutation.mutate({ outcome: "approve", remarks: approverRemarks || undefined })}
                >
                  <CheckCircle2 className="size-4" />
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => openDialog("reject", approverRemarks)}>
                  <XCircle className="size-4" />
                  Reject
                </Button>
                <Button size="sm" variant="outline" onClick={() => openDialog("approve-send-back", approverRemarks)}>
                  <Undo2 className="size-4" />
                  Send Back for Clarification
                </Button>
                <Button size="sm" variant="outline" onClick={() => openDialog("approve-hold", approverRemarks)}>
                  <PauseCircle className="size-4" />
                  Put On Hold
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDelegateLevel(String((request.assignedApproverLevel ?? 1) + 1));
                    openDialog("delegate", "");
                  }}
                >
                  <UserCog className="size-4" />
                  Delegate
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setReassignTo("");
                    openDialog("reassign", "");
                  }}
                >
                  <UserCog className="size-4" />
                  Reassign
                </Button>
              </div>
            </CardFooter>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>3. Decision Timeline</CardTitle>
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

              {dialog === "delegate" ? (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Target Approval Level</label>
                  <Select value={delegateLevel} onValueChange={setDelegateLevel}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Level 1</SelectItem>
                      <SelectItem value="2">Level 2</SelectItem>
                      <SelectItem value="3">Level 3</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              {dialog === "reassign" ? (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Assign To</label>
                  <Input
                    value={reassignTo}
                    onChange={(e) => setReassignTo(e.target.value)}
                    placeholder="e.g. Deputy Commissioner (Housing)"
                  />
                </div>
              ) : null}

              <Textarea
                value={dialogRemarks}
                onChange={(e) => setDialogRemarks(e.target.value)}
                placeholder={isAdverseDialog ? "Remarks (required)…" : "Remarks (optional)…"}
                rows={3}
              />

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button disabled={confirmDisabled} onClick={confirmDialog}>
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
