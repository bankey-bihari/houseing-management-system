import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  PauseCircle,
  ShieldOff,
  Undo2,
  UserCog,
  XCircle,
} from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { pendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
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

import { projectsGateway } from "../mocks/gateway";
import type { Project } from "@/domain/types";

type BadgeVariant = "outline" | "secondary" | "view" | "destructive";

const WORKLIST_STATUSES: Project["status"][] = ["draft", "pending-approval"];

const STATUS_LABEL: Record<Project["status"], string> = {
  draft: "Draft",
  "pending-approval": "Pending Approval",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

const STATUS_BADGE: Record<Project["status"], BadgeVariant> = {
  draft: "outline",
  "pending-approval": "secondary",
  approved: "view",
  published: "view",
  archived: "destructive",
};

type DialogKind = "delegate" | "reassign";

const DIALOG_META: Record<DialogKind, { title: string; description: string; confirmLabel: string }> = {
  delegate: {
    title: "Delegate to Another Level",
    description: "Route this project to a different configured approval level.",
    confirmLabel: "Delegate",
  },
  reassign: {
    title: "Reassign Approver",
    description: "Route this project to a different named approver at the same level.",
    confirmLabel: "Reassign",
  },
};

/**
 * F03-003 — Project Approval Worklist: Engineering Officer submit (draft) +
 * configured Approver decision (pending-approval), combined in one screen
 * per the CancellationApprovalWorklist precedent (Module 10) rather than a
 * split List + Detail pair. The Approver action set — Approve, Reject, Send
 * Back, Hold, Reassign, Delegate, Request Clarification — mirrors F02-004's
 * configured action list and Module 11's NocScrutinyDetail implementation of
 * it; "Send Back" and "Request Clarification" collapse into a single Send
 * Back for Clarification action, same simplification NOC/Cancellation use.
 * Approving a project sets status "approved", a prerequisite
 * ProjectPublishControl.publish() checks — publication itself stays a
 * separate, deliberate action on that screen.
 */
export function ProjectApprovalWorklist() {
  const { identity, toggleApprover } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("03");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const canSubmit = identity.kind === "engineeringOfficer";

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [approverLevelChoice, setApproverLevelChoice] = useState("1");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [dialogRemarks, setDialogRemarks] = useState("");
  const [delegateLevel, setDelegateLevel] = useState("2");
  const [reassignTo, setReassignTo] = useState("");

  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsGateway.list,
    enabled: canView,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["projects"] });

  const submitMutation = useMutation({
    mutationFn: (id: string) => projectsGateway.submit(id, identity.label),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const decideMutation = useMutation({
    mutationFn: (input: { id: string; outcome: "approve" | "reject" | "send-back" | "hold" }) =>
      projectsGateway.decide(input.id, identity.label, input.outcome, remarks.trim() || undefined),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setExpandedId(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reassignMutation = useMutation({
    mutationFn: (input: { id: string; kind: "delegate" | "reassign"; level?: number; assignedTo?: string }) =>
      projectsGateway.reassignApprover(input.id, identity.label, {
        kind: input.kind,
        level: input.level,
        assignedTo: input.assignedTo,
        remarks: dialogRemarks.trim() || undefined,
      }),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} updated`);
      setDialog(null);
      setDialogRemarks("");
      setReassignTo("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Project Approval Worklist not available"
          description="This identity has no submit/approval access to Module 03 — switch to the Engineering Officer or an approver identity."
        />
      </PageContainer>
    );
  }

  if (isLoading || !projects) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const approverEntry = identity.approverFor?.find((a) => a.moduleId === "03");
  const isConfiguredApprover = (project: Project) => !!approverEntry && approverEntry.level === (project.assignedApproverLevel ?? 1);

  const rows = projects
    .filter((p) => WORKLIST_STATUSES.includes(p.status))
    .sort((a, b) => {
      const aAt = a.history.at(-1)?.at ?? "";
      const bAt = b.history.at(-1)?.at ?? "";
      return aAt.localeCompare(bAt);
    });

  const pendingSubmitCount = rows.filter((p) => p.status === "draft").length;
  const pendingApprovalCount = rows.filter((p) => p.status === "pending-approval").length;

  function toggleExpanded(project: Project) {
    if (expandedId === project.id) {
      setExpandedId(null);
      setRemarks("");
      return;
    }
    setExpandedId(project.id);
    setRemarks("");
  }

  function openDialog(kind: DialogKind) {
    setDialogRemarks("");
    if (kind === "delegate") setDelegateLevel(String((expandedProject?.assignedApproverLevel ?? 1) + 1));
    if (kind === "reassign") setReassignTo("");
    setDialog(kind);
  }

  function confirmDialog() {
    if (!dialog || !expandedProject) return;
    if (dialog === "delegate") {
      reassignMutation.mutate({ id: expandedProject.id, kind: "delegate", level: Number(delegateLevel) });
    } else {
      reassignMutation.mutate({ id: expandedProject.id, kind: "reassign", assignedTo: reassignTo });
    }
  }

  const expandedProject = rows.find((p) => p.id === expandedId);
  const busy = submitMutation.isPending || decideMutation.isPending || reassignMutation.isPending;
  const confirmDisabled =
    !dialog || (dialog === "reassign" && !reassignTo.trim()) || reassignMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Project Approval Worklist"
        description="Submit draft projects and act on the configured approval queue — F03-003."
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
              onClick={() => toggleApprover("03", Number(approverLevelChoice))}
            >
              <UserCog className="size-4" />
              {approverEntry ? `Acting as Level ${approverEntry.level} Approver` : "Act as Approver"}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm font-medium text-muted-foreground">Pending Submission</p>
          <p className="text-2xl font-semibold">{pendingSubmitCount}</p>
        </div>
        <div className="rounded-lg border border-border p-4">
          <p className="text-sm font-medium text-muted-foreground">Pending Approval</p>
          <p className="text-2xl font-semibold">{pendingApprovalCount}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nothing pending"
          description="No project is currently awaiting submission or approval."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Pending Age</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((project) => {
              const isExpanded = expandedId === project.id;
              const lastAt = project.history.at(-1)?.at;
              const ageDays = lastAt ? pendingAgeDays(lastAt) : 0;
              const canActSubmit = canSubmit && project.status === "draft";
              const canActApprover = project.status === "pending-approval" && isConfiguredApprover(project);
              const isAdverse = remarks.trim().length === 0;

              const timelineSteps: TimelineStep[] = project.history.map((entry) => ({
                id: entry.id,
                title: entry.action,
                description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
                timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
                status: "complete",
              }));
              timelineSteps.push({ id: `${project.id}-current`, title: STATUS_LABEL[project.status], status: "current" });

              return (
                <Fragment key={project.id}>
                  <TableRow>
                    <TableCell className="font-medium">
                      {project.name}
                      <div className="text-sm text-muted-foreground">{project.id}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{project.location.city}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[project.status]} className="capitalize">
                        {STATUS_LABEL[project.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1">
                        {ageDays >= 7 ? <AlertTriangle className="size-3.5 text-destructive" /> : null}
                        {ageDays} {ageDays === 1 ? "day" : "days"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => toggleExpanded(project)}>
                        {isExpanded ? "Close" : "Review"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow>
                      <TableCell colSpan={5} className="bg-muted/30">
                        <div className="flex flex-col gap-4 py-2">
                          {project.assignedApproverLevel != null ? (
                            <p className="text-sm text-muted-foreground">
                              Assigned to Level {project.assignedApproverLevel}
                              {project.assignedTo ? ` — ${project.assignedTo}` : ""}.
                            </p>
                          ) : null}

                          <div>
                            <p className="mb-2 text-sm font-medium">Approval Timeline</p>
                            <Timeline steps={timelineSteps} />
                          </div>

                          {canActSubmit ? (
                            <div className="flex flex-col gap-3 border-t border-border pt-3">
                              <p className="text-sm text-muted-foreground">
                                Submitting routes this project to Level 1 approval.
                              </p>
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" disabled={busy} onClick={() => submitMutation.mutate(project.id)}>
                                  <CheckCircle2 className="size-4" />
                                  Submit for Approval
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          {canActApprover ? (
                            <div className="flex flex-col gap-3 border-t border-border pt-3">
                              <Textarea
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Remarks (required to reject, send back, or hold; optional to approve)…"
                                rows={3}
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  disabled={busy}
                                  onClick={() => decideMutation.mutate({ id: project.id, outcome: "approve" })}
                                >
                                  <CheckCircle2 className="size-4" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy || isAdverse}
                                  onClick={() => decideMutation.mutate({ id: project.id, outcome: "reject" })}
                                >
                                  <XCircle className="size-4" />
                                  Reject
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy || isAdverse}
                                  onClick={() => decideMutation.mutate({ id: project.id, outcome: "send-back" })}
                                >
                                  <Undo2 className="size-4" />
                                  Send Back for Clarification
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={busy || isAdverse}
                                  onClick={() => decideMutation.mutate({ id: project.id, outcome: "hold" })}
                                >
                                  <PauseCircle className="size-4" />
                                  Put On Hold
                                </Button>
                              </div>
                              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                                <Button size="sm" variant="ghost" onClick={() => openDialog("delegate")}>
                                  <UserCog className="size-4" />
                                  Delegate
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => openDialog("reassign")}>
                                  <UserCog className="size-4" />
                                  Reassign
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          {!canActSubmit && !canActApprover ? (
                            <p className="border-t border-border pt-3 text-sm text-muted-foreground">
                              {project.status === "draft"
                                ? "Only the Engineering Officer can submit this project for approval."
                                : `Toggle "Act as Approver" at Level ${project.assignedApproverLevel ?? 1} above to decide this project.`}
                            </p>
                          ) : null}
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
                placeholder="Remarks (optional)…"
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
