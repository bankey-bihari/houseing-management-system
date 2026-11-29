import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

import { projectsGateway } from "../mocks/gateway";
import type { Project } from "@/domain/types";

type BadgeVariant = "outline" | "secondary" | "view" | "destructive";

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

/**
 * F03-004 (scoped) — Project History Timeline: a read-only, chronological
 * merge of a project's approval worklist activity (`Project.history` —
 * submit/approve/reject/send-back/hold/delegate/reassign, F03-003) and its
 * publish/unpublish activity (`Project.publishHistory`, F03-003), capped
 * with the current status. Advanced cross-project search/export (the
 * register-level half of F03-004) is out of scope here — this is the
 * per-project timeline detail view. Sits at `:projectId/history`.
 */
export function ProjectHistoryTimeline() {
  const { projectId } = useParams<{ projectId: string }>();
  const { identity } = useIdentity();
  const badge = usePermission("03");

  const canView = identity.kind !== "citizen" && badge !== "—";

  const { data: project, isLoading } = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => projectsGateway.get(projectId!),
    enabled: !!projectId && canView,
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Project history not available"
          description="This identity has no access to Module 03 — switch to an Engineering Section, Approver, or oversight identity."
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

  const approvalEvents = project.history.map((entry) => ({ ...entry, category: "Approval" as const }));
  const publicationEvents = project.publishHistory.map((entry) => ({ ...entry, category: "Publication" as const }));

  const timelineSteps: TimelineStep[] = [...approvalEvents, ...publicationEvents]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((entry) => ({
      id: entry.id,
      title: entry.action,
      description: `${entry.category} · ${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
      timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
      status: "complete",
    }));
  timelineSteps.push({
    id: `${project.id}-current`,
    title: `Current status — ${STATUS_LABEL[project.status]}`,
    status: "current",
  });

  return (
    <PageContainer>
      <PageHeader
        title={`Project History — ${project.name}`}
        description="Status, approval, and publication event timeline — F03-004."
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
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Approval Events</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{approvalEvents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Publication Events</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{publicationEvents.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Event Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline steps={timelineSteps} />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
