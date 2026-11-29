import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays } from "date-fns";
import { ArrowLeft, CalendarClock, FileText, Megaphone } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { notificationsGateway } from "../mocks/gateway";
import { formatRupees } from "@/shared/lib/format";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** F05-003 Business Rule — only a published notification within its booking window is citizen-visible; everything else (draft/submitted/withdrawn, or published-but-outside-window) is suppressed. */
function isCurrentlyActive(status: string, opensAt: string, closesAt: string, now: Date): boolean {
  return status === "published" && now >= new Date(opensAt) && now <= new Date(closesAt);
}

/** F05-003 — Citizen Active Notification Visibility: notification detail (project/unit summary, terms/policy, document requirements). */
export function CitizenNotificationDetail() {
  const { notificationId } = useParams<{ notificationId: string }>();

  const { data: notification, isLoading: loadingNotification } = useQuery({
    queryKey: ["notifications", notificationId],
    queryFn: () => notificationsGateway.get(notificationId!),
    enabled: !!notificationId,
  });
  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ["projects", notification?.projectId],
    queryFn: () => projectsGateway.get(notification!.projectId),
    enabled: !!notification,
  });
  const { data: projectUnits, isLoading: loadingUnits } = useQuery({
    queryKey: ["units", "byProject", notification?.projectId],
    queryFn: () => unitsGateway.listByProject(notification!.projectId),
    enabled: !!notification,
  });

  const units = useMemo(() => {
    if (!notification || !projectUnits) return [];
    const ids = new Set(notification.unitIds);
    return projectUnits.filter((u) => ids.has(u.id));
  }, [notification, projectUnits]);

  const isLoading = loadingNotification || (!!notification && (loadingProject || loadingUnits));

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const now = new Date();
  const active = notification ? isCurrentlyActive(notification.status, notification.bookingWindow.opensAt, notification.bookingWindow.closesAt, now) : false;

  if (!notification || !active) {
    return (
      <PageContainer>
        <EmptyState
          icon={Megaphone}
          title="Notification not available"
          description="This notification is no longer active — it may have expired, been withdrawn, or not yet be open for booking."
          action={
            <Button asChild variant="outline">
              <Link to="/portal/notifications">
                <ArrowLeft />
                Back to Notifications
              </Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const daysLeft = differenceInCalendarDays(new Date(notification.bookingWindow.closesAt), now);

  return (
    <PageContainer>
      <PageHeader
        title={notification.title}
        description={project?.name ?? notification.projectId}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/portal/notifications">
              <ArrowLeft />
              Back to Notifications
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="size-4" />
            Booking Window
          </CardTitle>
          <Badge variant="view">
            {daysLeft >= 0 ? `${daysLeft} day${daysLeft === 1 ? "" : "s"} left to book` : "Closing today"}
          </Badge>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Opens</p>
            <p className="font-medium">{formatDate(notification.bookingWindow.opensAt)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Closes</p>
            <p className="font-medium">{formatDate(notification.bookingWindow.closesAt)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Project &amp; Unit Summary</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Project</p>
            <p className="font-medium">{project?.name ?? notification.projectId}</p>
            {project?.location ? (
              <p className="text-sm text-muted-foreground">
                {[project.location.zone, project.location.city].filter(Boolean).join(", ")}
              </p>
            ) : null}
          </div>
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Units Covered ({units.length})</p>
            {units.length === 0 ? (
              <p className="text-sm text-muted-foreground">No unit details available.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {units.map((unit) => (
                  <div key={unit.id} className="rounded-md border border-border px-3 py-2 text-sm">
                    <p className="font-medium">{unit.unitNo}</p>
                    <p className="text-muted-foreground">{unit.propertyType}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Price Summary</p>
              <p className="font-medium">{notification.priceSummary}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Booking Amount</p>
              <p className="font-medium">{formatRupees(notification.bookingAmount)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="size-4" />
            Required Documents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {notification.requiredDocuments.map((doc) => (
              <li key={doc} className="rounded-md border border-border px-3 py-2">
                {doc}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{notification.paymentSchedule}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cancellation / Refund Policy</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{notification.cancellationRefundPolicy}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Terms &amp; Conditions</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm">{notification.termsAndConditions}</p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
