import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, CheckCircle2, Eye, FileQuestion, FileText, FolderOpen, History, Pencil, ShieldOff } from "lucide-react";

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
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

const REGISTER_PATH = "/console/projects";

/** F03-001 — Project Detail: summary view with tabs into documents / approval / history. */
export function ProjectDetail() {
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
          title="Project Detail not available"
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
              <Link to={REGISTER_PATH}>Back to Project Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const approvalSteps: TimelineStep[] = project.history.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
    timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
    status: "complete",
  }));
  approvalSteps.push({ id: `${project.id}-current`, title: STATUS_LABEL[project.status], status: "current" });

  // Highest version per lineageId is the current copy — derived here, never stored (F03-002).
  const currentDocuments = [...project.documents]
    .sort((a, b) => b.version - a.version)
    .filter((doc, index, all) => all.findIndex((d) => d.lineageId === doc.lineageId) === index);

  return (
    <PageContainer>
      <PageHeader
        title={project.name}
        description={`${project.id} — F03-001 project summary.`}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to={REGISTER_PATH}>
                <ArrowLeft />
                Back to Project Register
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="publish">
                <Eye />
                Publish Control
              </Link>
            </Button>
            {badge === "F" ? (
              <Button asChild variant="outline" size="sm">
                <Link to="edit">
                  <Pencil />
                  Edit
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Key Facts</CardTitle>
            <Badge variant={STATUS_BADGE[project.status]} className="capitalize">
              {STATUS_LABEL[project.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Type</dt>
            <dd className="font-medium">{project.type}</dd>
            <dt className="text-muted-foreground">Layout</dt>
            <dd className="font-medium">{project.layout ?? "—"}</dd>
            <dt className="text-muted-foreground">Zone</dt>
            <dd className="font-medium">{project.location.zone}</dd>
            <dt className="text-muted-foreground">City / Phase</dt>
            <dd className="font-medium">
              {project.location.city}
              {project.location.phase ? ` · Phase ${project.location.phase}` : ""}
            </dd>
            <dt className="text-muted-foreground">Total Units</dt>
            <dd className="font-tabular font-medium">{project.unitCounts.total}</dd>
            <dt className="text-muted-foreground">Completion Date</dt>
            <dd className="font-medium">{project.completionDate ? format(new Date(project.completionDate), "d MMM yyyy") : "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Summary</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="approval">Approval</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Booking Window</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-y-2 text-sm sm:grid-cols-4">
              <span className="text-muted-foreground">Opens</span>
              <span>{project.bookingWindow ? format(new Date(project.bookingWindow.opensAt), "d MMM yyyy") : "—"}</span>
              <span className="text-muted-foreground">Closes</span>
              <span>{project.bookingWindow ? format(new Date(project.bookingWindow.closesAt), "d MMM yyyy") : "—"}</span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Amenities</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {project.amenities.length > 0 ? (
                project.amenities.map((amenity) => (
                  <Badge key={amenity} variant="outline" className="gap-1 py-1">
                    <CheckCircle2 aria-hidden className="size-3.5 text-badge-approve" />
                    {amenity}
                  </Badge>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No amenities recorded.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Documents &amp; Media</CardTitle>
            </CardHeader>
            <CardContent>
              {currentDocuments.length > 0 ? (
                <ul className="flex flex-col divide-y divide-border">
                  {currentDocuments.map((doc) => (
                    <li key={doc.lineageId} className="flex items-center justify-between gap-4 py-3">
                      <div className="flex items-center gap-3">
                        <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">{doc.title}</p>
                          <p className="text-xs text-muted-foreground capitalize">
                            {doc.documentType.replace("-", " ")} · v{doc.version}
                          </p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
              )}
              <div className="mt-4">
                <Button asChild variant="outline" size="sm">
                  <Link to="documents">
                    <FolderOpen />
                    Open Documents &amp; Media
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approval" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Approval Status</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {project.assignedApproverLevel != null ? (
                <p className="text-sm text-muted-foreground">
                  Assigned to Level {project.assignedApproverLevel}
                  {project.assignedTo ? ` — ${project.assignedTo}` : ""}.
                </p>
              ) : null}
              <Timeline steps={approvalSteps} />
              <div>
                <Button asChild variant="outline" size="sm">
                  <Link to={`${REGISTER_PATH}/approvals`}>Open Approval Worklist</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Status, Approval &amp; Publication Timeline</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Full chronological event timeline (F03-004) — {project.history.length} approval event
                {project.history.length === 1 ? "" : "s"}, {project.publishHistory.length} publication event
                {project.publishHistory.length === 1 ? "" : "s"}.
              </p>
              <div>
                <Button asChild variant="outline" size="sm">
                  <Link to="history">
                    <History />
                    Open Full Timeline
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
