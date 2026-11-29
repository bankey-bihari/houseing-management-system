import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, ClipboardCheck, PauseCircle, Send, ShieldOff, Undo2, UserCog, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { pendingAgeDays } from "@/domain/calculations";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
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

import { unitsGateway, changeRequestsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import type { Unit, UnitChangeRequest, UnitLayout } from "@/domain/types";

type BadgeVariant = "outline" | "secondary" | "view" | "approve" | "create" | "destructive";

/** Requests that still need action; "released"/"rejected"/"sent-back"/"on-hold" have left the active queue. */
const WORKLIST_STATUSES: UnitChangeRequest["status"][] = ["pending", "approved"];

const STATUS_LABEL: Record<UnitChangeRequest["status"], string> = {
  pending: "Pending Approval",
  approved: "Approved — Awaiting Release",
  released: "Released",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
};

const STATUS_BADGE: Record<UnitChangeRequest["status"], BadgeVariant> = {
  pending: "secondary",
  approved: "view",
  released: "create",
  rejected: "destructive",
  "sent-back": "destructive",
  "on-hold": "outline",
};

const FIELD_LABEL: Partial<Record<keyof Unit, string>> = {
  propertyType: "Property Type",
  facing: "Facing",
  constructionStatus: "Construction Status",
  amenities: "Amenities",
  tower: "Tower",
  floor: "Floor",
};

const PRICING_LABEL: Record<keyof Unit["pricing"], string> = {
  basePrice: "Base Price",
  bookingAmount: "Booking Amount",
  gst: "GST",
  registrationCharge: "Registration Charge",
  maintenanceCharge: "Maintenance Charge",
  otherCharges: "Other Charges",
};

function formatValue(key: keyof Unit, value: unknown): string {
  if (value == null) return "—";
  if (key === "areas") {
    const a = value as Unit["areas"];
    return `${a.carpet} / ${a.builtUp} sq.ft. (carpet/built-up)`;
  }
  if (key === "layout") {
    const l = value as UnitLayout;
    return `${l.bedrooms} bed, ${l.bathrooms} bath, ${l.balconies} balcony, ${l.parking} parking`;
  }
  if (Array.isArray(value)) return value.length ? value.join(", ") : "—";
  return String(value);
}

/** Field-by-field before/after rows for review display, derived from the request's typed `before`/`after: Partial<Unit>`. */
function diffRows(before: Partial<Unit>, after: Partial<Unit>): { label: string; before: string; after: string }[] {
  const rows: { label: string; before: string; after: string }[] = [];
  const keys = new Set<keyof Unit>([...(Object.keys(before) as (keyof Unit)[]), ...(Object.keys(after) as (keyof Unit)[])]);

  for (const key of keys) {
    if (key === "pricing") {
      const b = (before.pricing ?? {}) as Partial<Unit["pricing"]>;
      const a = (after.pricing ?? {}) as Partial<Unit["pricing"]>;
      for (const pk of Object.keys(PRICING_LABEL) as (keyof Unit["pricing"])[]) {
        if (b[pk] !== a[pk] && a[pk] !== undefined) {
          rows.push({ label: PRICING_LABEL[pk], before: formatRupees(b[pk] ?? 0), after: formatRupees(a[pk] ?? 0) });
        }
      }
      continue;
    }
    rows.push({ label: FIELD_LABEL[key] ?? String(key), before: formatValue(key, before[key]), after: formatValue(key, after[key]) });
  }
  return rows;
}

type DialogKind = "delegate" | "reassign";

const DIALOG_META: Record<DialogKind, { title: string; description: string; confirmLabel: string }> = {
  delegate: {
    title: "Delegate to Another Level",
    description: "Route this change request to a different configured approval level.",
    confirmLabel: "Delegate",
  },
  reassign: {
    title: "Reassign Approver",
    description: "Route this change request to a different named approver at the same level.",
    confirmLabel: "Reassign",
  },
};

/**
 * F04-005 screen 9 — Change Approval Worklist: the configured Approver's
 * queue for material changes proposed on `UnitChangeRequest.tsx` (screen 8).
 * The Approver action set — Approve, Reject, Send Back, Hold, Reassign,
 * Delegate — mirrors F02-004's generic action list and the
 * ProjectApprovalWorklist/CancellationApprovalWorklist precedent ("Send
 * Back" folds in "Request Clarification"). Release is a deliberate second
 * step after Approve: approving never touches the `Unit`, only a later,
 * explicit Release call applies the request's `after` values and refreshes
 * the citizen-facing record.
 */
export function UnitChangeApproval() {
  const { identity, isApproverFor, toggleApprover } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("04");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const isActingApprover = isApproverFor("04");

  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [remarks, setRemarks] = useState("");
  const [approverLevelChoice, setApproverLevelChoice] = useState("1");
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [dialogRemarks, setDialogRemarks] = useState("");
  const [delegateLevel, setDelegateLevel] = useState("2");
  const [reassignTo, setReassignTo] = useState("");

  const { data: requests, isLoading: loadingRequests } = useQuery({
    queryKey: ["unitChangeRequests", "worklist"],
    queryFn: changeRequestsGateway.list,
    enabled: canView,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list, enabled: canView });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list, enabled: canView });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["unitChangeRequests"] });
    queryClient.invalidateQueries({ queryKey: ["units"] });
  };

  const decideMutation = useMutation({
    mutationFn: (input: { id: string; outcome: "approve" | "reject" | "send-back" | "hold" }) =>
      changeRequestsGateway.decide(input.id, identity.label, input.outcome, remarks.trim() || undefined),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} — ${STATUS_LABEL[updated.status]}`);
      setExpandedId(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const releaseMutation = useMutation({
    mutationFn: (id: string) => changeRequestsGateway.release(id, identity.label, remarks.trim() || undefined),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} released to the published listing.`);
      setExpandedId(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reassignMutation = useMutation({
    mutationFn: (input: { id: string; kind: "delegate" | "reassign"; level?: number; assignedTo?: string }) =>
      changeRequestsGateway.reassignApprover(input.id, identity.label, {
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
          title="Change Approval Worklist not available"
          description="This identity has no review/approval access to Module 04 — switch to an oversight identity or an approver identity."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequests || loadingUnits;

  if (isLoading || !requests || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const unitById = new Map(units.map((u) => [u.id, u]));
  const projectById = new Map((projects ?? []).map((p) => [p.id, p]));

  function unitLabel(unitId: string): string {
    const unit = unitById.get(unitId);
    if (!unit) return unitId;
    const project = projectById.get(unit.projectId);
    return `${unit.unitNo}${project ? ` — ${project.name}` : ""}`;
  }

  const rows = requests
    .filter((r) => WORKLIST_STATUSES.includes(r.status))
    .sort((a, b) => {
      const aAt = a.history.at(-1)?.at ?? a.requestedAt;
      const bAt = b.history.at(-1)?.at ?? b.requestedAt;
      return aAt.localeCompare(bAt);
    });

  const pendingCount = rows.filter((r) => r.status === "pending").length;
  const awaitingReleaseCount = rows.filter((r) => r.status === "approved").length;

  function toggleExpanded(request: UnitChangeRequest) {
    if (expandedId === request.id) {
      setExpandedId(null);
      setRemarks("");
      return;
    }
    setExpandedId(request.id);
    setRemarks("");
  }

  function openDialog(kind: DialogKind) {
    setDialogRemarks("");
    if (kind === "delegate") setDelegateLevel(String((expandedRequest?.assignedApproverLevel ?? 1) + 1));
    if (kind === "reassign") setReassignTo("");
    setDialog(kind);
  }

  function confirmDialog() {
    if (!dialog || !expandedRequest) return;
    if (dialog === "delegate") {
      reassignMutation.mutate({ id: expandedRequest.id, kind: "delegate", level: Number(delegateLevel) });
    } else {
      reassignMutation.mutate({ id: expandedRequest.id, kind: "reassign", assignedTo: reassignTo });
    }
  }

  const expandedRequest = rows.find((r) => r.id === expandedId);
  const busy = decideMutation.isPending || releaseMutation.isPending || reassignMutation.isPending;
  const confirmDisabled = !dialog || (dialog === "reassign" && !reassignTo.trim()) || reassignMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Change Approval Worklist"
        description="Configured review of post-publish unit change requests, with approve/reject/send-back and controlled release — F04-005."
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
              variant={isActingApprover ? "secondary" : "outline"}
              size="sm"
              onClick={() => toggleApprover("04", Number(approverLevelChoice))}
            >
              <UserCog className="size-4" />
              {isActingApprover ? "Acting as Approver" : "Act as Approver"}
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pendingCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Approved — Awaiting Release</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{awaitingReleaseCount}</p>
          </CardContent>
        </Card>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nothing pending"
          description="No change request is currently awaiting approval or release."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Change Ref</TableHead>
              <TableHead>Unit / Project</TableHead>
              <TableHead>Requested By</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Pending Age</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((request) => {
              const isExpanded = expandedId === request.id;
              const lastAt = request.history.at(-1)?.at ?? request.requestedAt;
              const ageDays = pendingAgeDays(lastAt);
              const canActApprover = isActingApprover && request.status === "pending";
              const canRelease = isActingApprover && request.status === "approved";
              const isAdverse = remarks.trim().length === 0;

              const timelineSteps: TimelineStep[] = request.history.map((entry) => ({
                id: entry.id,
                title: entry.action,
                description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
                timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
                status: "complete",
              }));
              timelineSteps.push({ id: `${request.id}-current`, title: STATUS_LABEL[request.status], status: "current" });

              const rows2 = diffRows(request.before, request.after);

              return (
                <Fragment key={request.id}>
                  <TableRow>
                    <TableCell className="font-medium">{request.id}</TableCell>
                    <TableCell className="text-muted-foreground">{unitLabel(request.unitId)}</TableCell>
                    <TableCell>{request.requestedBy}</TableCell>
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
                            <p className="text-sm font-medium">Reason</p>
                            <p className="text-sm text-muted-foreground">{request.reason}</p>
                          </div>

                          {rows2.length > 0 ? (
                            <div>
                              <p className="mb-2 text-sm font-medium">Before / After</p>
                              <div className="flex flex-col gap-1">
                                {rows2.map((row) => (
                                  <div key={row.label} className="grid grid-cols-3 gap-2 border-b border-border pb-2 text-sm last:border-0">
                                    <span className="font-medium">{row.label}</span>
                                    <span className="text-muted-foreground line-through">{row.before}</span>
                                    <span className="font-medium">{row.after}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          {request.supportingDocuments.length > 0 ? (
                            <div>
                              <p className="text-sm font-medium">Supporting Documents</p>
                              <ul className="text-sm text-muted-foreground">
                                {request.supportingDocuments.map((doc) => (
                                  <li key={doc.id}>{doc.title}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}

                          {request.assignedApproverLevel != null ? (
                            <p className="text-sm text-muted-foreground">
                              Assigned to Level {request.assignedApproverLevel}
                              {request.assignedTo ? ` — ${request.assignedTo}` : ""}.
                            </p>
                          ) : null}

                          <div>
                            <p className="mb-2 text-sm font-medium">Decision Timeline</p>
                            <Timeline steps={timelineSteps} />
                          </div>

                          {canActApprover ? (
                            <div className="flex flex-col gap-3 border-t border-border pt-3">
                              <Textarea
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                placeholder="Remarks (required to reject, send back, or hold; optional to approve)…"
                                rows={3}
                              />
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" disabled={busy} onClick={() => decideMutation.mutate({ id: request.id, outcome: "approve" })}>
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

                          {canRelease ? (
                            <div className="flex flex-col gap-3 border-t border-border pt-3">
                              <p className="text-sm text-muted-foreground">
                                Releasing applies the approved values to the published unit record and refreshes the citizen-facing listing.
                              </p>
                              <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Remarks (optional)…" rows={2} />
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" disabled={busy} onClick={() => releaseMutation.mutate(request.id)}>
                                  <Send className="size-4" />
                                  Release
                                </Button>
                              </div>
                            </div>
                          ) : null}

                          {!canActApprover && !canRelease ? (
                            <p className="border-t border-border pt-3 text-sm text-muted-foreground">
                              {request.status === "pending"
                                ? `Toggle "Act as Approver" at Level ${request.assignedApproverLevel ?? 1} above to decide this request.`
                                : "Toggle \"Act as Approver\" above to release this approved change."}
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
                  <Input value={reassignTo} onChange={(e) => setReassignTo(e.target.value)} placeholder="e.g. Deputy Commissioner (Housing)" />
                </div>
              ) : null}

              <Textarea value={dialogRemarks} onChange={(e) => setDialogRemarks(e.target.value)} placeholder="Remarks (optional)…" rows={3} />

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
