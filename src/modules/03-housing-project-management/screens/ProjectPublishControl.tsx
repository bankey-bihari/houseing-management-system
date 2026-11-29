import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff, FileQuestion, ShieldOff } from "lucide-react";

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

const STATUS_LABEL: Record<Project["status"], string> = {
  draft: "Draft",
  "pending-approval": "Pending Approval",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

const STATUS_BADGE: Record<Project["status"], "outline" | "secondary" | "view" | "destructive"> = {
  draft: "outline",
  "pending-approval": "secondary",
  approved: "secondary",
  published: "view",
  archived: "destructive",
};

type Action = "publish" | "unpublish";

const ACTION_META: Record<Action, { title: string; description: string; confirmLabel: string }> = {
  publish: {
    title: "Publish Project",
    description: "The project becomes visible to citizens in the portal's inventory browse and explore views.",
    confirmLabel: "Publish",
  },
  unpublish: {
    title: "Unpublish Project",
    description: "The project is hidden from citizens immediately. Unit inventory itself is unaffected — only visibility changes.",
    confirmLabel: "Unpublish",
  },
};

/**
 * F03-003 (scoped) — Project Publish Control: toggles `Project.status`
 * between `published` and `archived`, the citizen-visibility flag Module
 * 06's `listPublished()` reads. Full submit/approve/reject workflow is out
 * of scope here — this is the publish/unpublish action plus its history.
 */
export function ProjectPublishControl() {
  const { projectId } = useParams<{ projectId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("03");

  const [dialogAction, setDialogAction] = useState<Action | null>(null);
  const [remarks, setRemarks] = useState("");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canAct = badge === "F";

  const { data: project, isLoading } = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => projectsGateway.get(projectId!),
    enabled: !!projectId && canView,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["projects"] });
  };

  const publishMutation = useMutation({
    mutationFn: () => projectsGateway.publish(project!.id, identity.label, remarks),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.name} published`);
      setDialogAction(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const unpublishMutation = useMutation({
    mutationFn: () => projectsGateway.unpublish(project!.id, identity.label, remarks),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.name} unpublished`);
      setDialogAction(null);
      setRemarks("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Publish control not available"
          description="This identity has no access to Module 03 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!project) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Project not found"
          description={`No project exists with reference ${projectId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Project Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const canPublish = project.status === "approved";
  const canUnpublish = project.status === "published";
  const action: Action = canUnpublish ? "unpublish" : "publish";
  const confirmDisabled = !dialogAction || publishMutation.isPending || unpublishMutation.isPending;

  function openDialog() {
    setRemarks("");
    setDialogAction(action);
  }

  function confirmDialog() {
    if (dialogAction === "publish") publishMutation.mutate();
    else if (dialogAction === "unpublish") unpublishMutation.mutate();
  }

  const timelineSteps: TimelineStep[] = project.publishHistory.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
    timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
    status: "complete",
  }));

  return (
    <PageContainer>
      <PageHeader
        title={`Publish Control — ${project.name}`}
        description="Publish or unpublish this project's citizen visibility, with full history — F03-003."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="../..">
              <ArrowLeft />
              Back to Project Register
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Project Summary</CardTitle>
            <Badge variant={STATUS_BADGE[project.status]} className="capitalize">
              {STATUS_LABEL[project.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Project Code</dt>
            <dd className="font-medium">{project.id}</dd>
            <dt className="text-muted-foreground">Type</dt>
            <dd className="font-medium">{project.type}</dd>
            <dt className="text-muted-foreground">Location</dt>
            <dd className="font-medium">{project.location.city}</dd>
            <dt className="text-muted-foreground">Zone</dt>
            <dd className="font-medium">{project.location.zone}</dd>
          </dl>
        </CardContent>
        <CardFooter className="flex flex-col items-start gap-3 border-t border-border pt-4">
          {!canAct ? (
            <p className="text-sm text-muted-foreground">Only an authorised officer (Engineering Section) can publish or unpublish this project.</p>
          ) : canPublish || canUnpublish ? (
            <Button
              size="sm"
              variant={action === "unpublish" ? "destructive" : "default"}
              onClick={openDialog}
            >
              {action === "unpublish" ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {ACTION_META[action].confirmLabel}
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">
              This project must complete the approval worklist (F03-003) before it can be published — current status: {STATUS_LABEL[project.status]}.
            </p>
          )}
        </CardFooter>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Publish / Unpublish History</CardTitle>
          <CardDescription>Every visibility change made against this project, oldest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {timelineSteps.length > 0 ? (
            <Timeline steps={timelineSteps} />
          ) : (
            <p className="text-sm text-muted-foreground">No publish activity yet.</p>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogAction !== null} onOpenChange={(open) => !open && setDialogAction(null)}>
        <DialogContent>
          {dialogAction ? (
            <>
              <DialogHeader>
                <DialogTitle>{ACTION_META[dialogAction].title}</DialogTitle>
                <DialogDescription>{ACTION_META[dialogAction].description}</DialogDescription>
              </DialogHeader>
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Remarks (optional)…"
                rows={3}
              />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button
                  variant={dialogAction === "unpublish" ? "destructive" : "default"}
                  disabled={confirmDisabled}
                  onClick={confirmDialog}
                >
                  {ACTION_META[dialogAction].confirmLabel}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
