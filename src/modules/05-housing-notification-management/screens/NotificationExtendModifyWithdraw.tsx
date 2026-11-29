import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, FileQuestion, Pencil, ShieldOff, UserCog, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { DatePicker } from "@/shared/components/ui/date-picker";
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

import { notificationsGateway } from "../mocks/gateway";
import { DOCUMENT_OPTIONS } from "./NotificationCreateEdit";
import type { NotificationChangeAction, NotificationRevisedContent } from "@/domain/types";

const REGISTER_PATH = "/console/notifications";

const ACTION_LABEL: Record<NotificationChangeAction, string> = {
  extend: "Extend Booking Window",
  modify: "Modify Content",
  withdraw: "Withdraw",
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** F05-002 — Notification Extend, Modify & Withdraw: officer proposes a change (revised dates/content or a withdrawal reason), a configured Approver decides it, and every cycle is kept in an immutable change history. */
export function NotificationExtendModifyWithdraw() {
  const { notificationId } = useParams<{ notificationId: string }>();
  const queryClient = useQueryClient();
  const { identity, isApproverFor, toggleApprover } = useIdentity();
  const badge = usePermission("05");
  const canPropose = badge === "F";
  const isApprover = isApproverFor("05");

  const [action, setAction] = useState<NotificationChangeAction>("extend");
  const [reason, setReason] = useState("");
  const [opensAt, setOpensAt] = useState<Date | undefined>(undefined);
  const [closesAt, setClosesAt] = useState<Date | undefined>(undefined);
  const [revised, setRevised] = useState<NotificationRevisedContent>({});
  const [decideDialog, setDecideDialog] = useState<"approved" | "rejected" | null>(null);
  const [decisionRemarks, setDecisionRemarks] = useState("");

  const { data: notification, isLoading } = useQuery({
    queryKey: ["notifications", notificationId],
    queryFn: () => notificationsGateway.get(notificationId!),
    enabled: !!notificationId,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const proposeMutation = useMutation({
    mutationFn: () =>
      notificationsGateway.proposeChange(notification!.id, identity.label, {
        action,
        reason,
        revisedBookingWindow:
          action === "extend" && opensAt && closesAt
            ? { opensAt: format(opensAt, "yyyy-MM-dd"), closesAt: format(closesAt, "yyyy-MM-dd") }
            : undefined,
        revisedContent: action === "modify" ? revised : undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast.success("Change request submitted for approval");
      setReason("");
      setRevised({});
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const decideMutation = useMutation({
    mutationFn: (outcome: "approved" | "rejected") =>
      notificationsGateway.decideChange(notification!.id, identity.label, outcome, decisionRemarks),
    onSuccess: (_updated, outcome) => {
      invalidate();
      toast.success(outcome === "approved" ? "Change request approved and applied" : "Change request rejected");
      setDecideDialog(null);
      setDecisionRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function toggleDoc(doc: string, checked: boolean) {
    setRevised((prev) => {
      const current = prev.requiredDocuments ?? notification?.requiredDocuments ?? [];
      return { ...prev, requiredDocuments: checked ? [...current, doc] : current.filter((d) => d !== doc) };
    });
  }

  if (badge === "—" && !isApprover) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Not available"
          description="This identity has no access to Module 05 — switch identities to manage housing notifications."
        />
      </PageContainer>
    );
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!notification) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Notification not found"
          description={`No notification exists with reference ${notificationId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Notification Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const pendingChange = notification.changeHistory.find((c) => c.status === "pending-approval");
  const withinBookingEnd = new Date() <= new Date(notification.bookingWindow.closesAt);
  const canProposeNow = canPropose && notification.status === "published" && !pendingChange && withinBookingEnd;
  const canDecideNow = isApprover && !!pendingChange;

  const proposeDisabled =
    proposeMutation.isPending ||
    !reason.trim() ||
    (action === "extend" && (!opensAt || !closesAt || closesAt < opensAt)) ||
    (action === "modify" && Object.keys(revised).length === 0);

  const timelineSteps: TimelineStep[] = notification.changeHistory.map((c) => ({
    id: c.id,
    title: `${ACTION_LABEL[c.action]} — ${c.status === "pending-approval" ? "Pending Approval" : c.status === "approved" ? "Approved" : "Rejected"}`,
    description: [
      `Requested by ${c.requestedBy}: ${c.reason}`,
      c.decidedBy ? `Decided by ${c.decidedBy}${c.decisionRemarks ? ` — ${c.decisionRemarks}` : ""}` : undefined,
    ]
      .filter(Boolean)
      .join(" · "),
    timestamp: format(new Date(c.decidedAt ?? c.requestedAt), "d MMM yyyy, h:mm a"),
    status: c.status === "pending-approval" ? "current" : "complete",
  }));

  return (
    <PageContainer>
      <PageHeader
        title={`Extend / Modify / Withdraw — ${notification.title}`}
        description="Revised dates/content or a withdrawal reason, gated by configured approval, with full change history — F05-002."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={isApprover ? "secondary" : "outline"}
              size="sm"
              onClick={() => toggleApprover("05")}
            >
              <UserCog className="size-4" />
              {isApprover ? "Acting as Approver" : "Act as Approver"}
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to={REGISTER_PATH}>
                <ArrowLeft />
                Back to Notification Register
              </Link>
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Notification Summary</CardTitle>
            <Badge variant={notification.status === "published" ? "view" : notification.status === "withdrawn" ? "destructive" : "outline"} className="capitalize">
              {notification.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Notification</dt>
            <dd className="font-medium">{notification.id}</dd>
            <dt className="text-muted-foreground">Booking Window</dt>
            <dd className="font-medium">
              {formatDate(notification.bookingWindow.opensAt)} – {formatDate(notification.bookingWindow.closesAt)}
            </dd>
            <dt className="text-muted-foreground">Price Summary</dt>
            <dd className="font-medium">{notification.priceSummary}</dd>
            <dt className="text-muted-foreground">Booking Amount</dt>
            <dd className="font-medium">Rs. {notification.bookingAmount.toLocaleString("en-IN")}</dd>
          </dl>
        </CardContent>
      </Card>

      {pendingChange ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="size-4" />
              Pending Change Request
            </CardTitle>
            <CardDescription>{ACTION_LABEL[pendingChange.action]} — awaiting a configured Approver's decision.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p>
              <span className="text-muted-foreground">Requested by </span>
              <span className="font-medium">{pendingChange.requestedBy}</span>
              <span className="text-muted-foreground"> — {format(new Date(pendingChange.requestedAt), "d MMM yyyy, h:mm a")}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Reason: </span>
              {pendingChange.reason}
            </p>
            {pendingChange.revisedBookingWindow ? (
              <p>
                <span className="text-muted-foreground">Revised window: </span>
                {formatDate(pendingChange.revisedBookingWindow.opensAt)} – {formatDate(pendingChange.revisedBookingWindow.closesAt)}
              </p>
            ) : null}
            {pendingChange.revisedContent ? (
              <ul className="list-inside list-disc text-muted-foreground">
                {Object.entries(pendingChange.revisedContent).map(([key, value]) => (
                  <li key={key}>
                    <span className="font-medium text-foreground">{key}:</span> {Array.isArray(value) ? value.join(", ") : String(value)}
                  </li>
                ))}
              </ul>
            ) : null}
          </CardContent>
          <CardFooter className="flex flex-col items-start gap-3 border-t border-border pt-4">
            {canDecideNow ? (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => setDecideDialog("approved")}>
                  Approve
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setDecideDialog("rejected")}>
                  <XCircle className="size-4" />
                  Reject
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Only a configured Approver for Module 05 can decide this change request.
              </p>
            )}
          </CardFooter>
        </Card>
      ) : canProposeNow ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Pencil className="size-4" />
              Propose a Change
            </CardTitle>
            <CardDescription>Permitted only before booking end, and only one change request may be pending at a time.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium">Action</label>
                <Select value={action} onValueChange={(v) => setAction(v as NotificationChangeAction)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="extend">Extend Booking Window</SelectItem>
                    <SelectItem value="modify">Modify Content</SelectItem>
                    <SelectItem value="withdraw">Withdraw</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {action === "extend" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Revised Booking Opens</label>
                  <DatePicker value={opensAt} onChange={setOpensAt} />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Revised Booking Closes</label>
                  <DatePicker value={closesAt} onChange={setClosesAt} />
                </div>
              </div>
            ) : null}

            {action === "modify" ? (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Title</label>
                  <Input
                    defaultValue={notification.title}
                    onChange={(e) => setRevised((prev) => ({ ...prev, title: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Price Summary</label>
                  <Textarea
                    defaultValue={notification.priceSummary}
                    rows={2}
                    onChange={(e) => setRevised((prev) => ({ ...prev, priceSummary: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Booking Amount (Rs.)</label>
                  <Input
                    type="number"
                    min={0}
                    defaultValue={notification.bookingAmount}
                    onChange={(e) => setRevised((prev) => ({ ...prev, bookingAmount: e.target.valueAsNumber }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Required Documents</label>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {DOCUMENT_OPTIONS.map((doc) => (
                      <label key={doc} className="flex items-center gap-2.5 text-sm font-normal">
                        <Checkbox
                          checked={(revised.requiredDocuments ?? notification.requiredDocuments).includes(doc)}
                          onCheckedChange={(checked) => toggleDoc(doc, checked === true)}
                        />
                        {doc}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Payment Schedule</label>
                  <Textarea
                    defaultValue={notification.paymentSchedule}
                    rows={2}
                    onChange={(e) => setRevised((prev) => ({ ...prev, paymentSchedule: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Cancellation / Refund Policy</label>
                  <Textarea
                    defaultValue={notification.cancellationRefundPolicy}
                    rows={2}
                    onChange={(e) => setRevised((prev) => ({ ...prev, cancellationRefundPolicy: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Terms &amp; Conditions</label>
                  <Textarea
                    defaultValue={notification.termsAndConditions}
                    rows={3}
                    onChange={(e) => setRevised((prev) => ({ ...prev, termsAndConditions: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium">Reason{action === "withdraw" ? " for Withdrawal" : ""}</label>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Mandatory — the rationale for this change, entered into the audit trail." />
            </div>
          </CardContent>
          <CardFooter className="border-t border-border pt-4">
            <Button disabled={proposeDisabled} onClick={() => proposeMutation.mutate()}>
              Submit for Approval
            </Button>
          </CardFooter>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">
              {notification.status !== "published"
                ? `Only a published notification can be extended, modified, or withdrawn — current status: ${notification.status}.`
                : !withinBookingEnd
                  ? "Changes are not permitted after booking end."
                  : "Only an authorised officer (Housing Estate Section) can propose a change."}
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Change History</CardTitle>
          <CardDescription>Every extend/modify/withdraw request against this notification, oldest first — immutable once decided.</CardDescription>
        </CardHeader>
        <CardContent>
          {timelineSteps.length > 0 ? <Timeline steps={timelineSteps} /> : <p className="text-sm text-muted-foreground">No change requests yet.</p>}
        </CardContent>
      </Card>

      <Dialog open={decideDialog !== null} onOpenChange={(open) => !open && setDecideDialog(null)}>
        <DialogContent>
          {decideDialog ? (
            <>
              <DialogHeader>
                <DialogTitle>{decideDialog === "approved" ? "Approve Change Request" : "Reject Change Request"}</DialogTitle>
                <DialogDescription>
                  {decideDialog === "approved"
                    ? "The change is applied immediately and citizen visibility refreshes accordingly."
                    : "The notification is left unchanged. This decision is recorded in the change history."}
                </DialogDescription>
              </DialogHeader>
              <Textarea
                value={decisionRemarks}
                onChange={(e) => setDecisionRemarks(e.target.value)}
                placeholder="Remarks (optional)…"
                rows={3}
              />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  variant={decideDialog === "rejected" ? "destructive" : "default"}
                  disabled={decideMutation.isPending}
                  onClick={() => decideMutation.mutate(decideDialog)}
                >
                  {decideDialog === "approved" ? "Approve" : "Reject"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
