import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ClipboardList, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import type { Application, Booking } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const APPLICATION_STATUS_LABEL: Record<Application["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "verification-pending": "Verification Pending",
  "clarification-requested": "Clarification Requested",
  recommended: "Recommended",
  approved: "Approved",
  rejected: "Rejected",
};

const APPLICATION_STATUS_BADGE: Record<Application["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "verification-pending": "approve",
  "clarification-requested": "approve",
  recommended: "approve",
  approved: "create",
  rejected: "destructive",
};

const BOOKING_STATUS_LABEL: Record<Booking["status"], string> = {
  "pending-payment": "Payment Pending",
  confirmed: "Booking Confirmed",
  cancelled: "Booking Cancelled",
};

const BOOKING_STATUS_BADGE: Record<Booking["status"], BadgeVariant> = {
  "pending-payment": "approve",
  confirmed: "create",
  cancelled: "destructive",
};

/** F06-005 — "My Housing" case list: every application/booking owned by the logged-in citizen (F06-004). */
export function MyHousingCaseList() {
  const { identity } = useIdentity();

  const { data: applications, isLoading: loadingApplications } = useQuery({
    queryKey: ["applications", "citizen", identity.citizenId],
    queryFn: () => applicationsGateway.listByCitizen(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const { data: bookings, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "citizen", identity.citizenId],
    queryFn: () => bookingsGateway.listByCitizen(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="My Housing is citizen-only"
          description="Switch to the Citizen identity to view your application and booking status."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingApplications || loadingBookings || loadingUnits || loadingProjects;

  if (isLoading || !applications || !bookings || !units || !projects) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const bookingByApplicationId = new Map(bookings.map((b) => [b.booking.applicationId, b]));

  return (
    <PageContainer>
      <PageHeader
        title="My Housing"
        description="Your applications and bookings, and where each one stands — F06-005."
        actions={
          <Button asChild variant="outline">
            <Link to="/portal/inventory">Browse homes</Link>
          </Button>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No housing cases yet"
          description="Browse BDA's published homes and start your first application — it takes just a few minutes."
          action={
            <Button asChild>
              <Link to="/portal/inventory">Browse homes</Link>
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Case Ref</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Applied On</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {applications.map((application) => {
              const unit = units.find((u) => u.id === application.unitId);
              const project = unit ? projects.find((p) => p.id === unit.projectId) : undefined;
              const bookingInfo = bookingByApplicationId.get(application.id);

              const caseRef = bookingInfo ? bookingInfo.booking.id : application.id;
              const statusLabel = bookingInfo
                ? BOOKING_STATUS_LABEL[bookingInfo.booking.status]
                : APPLICATION_STATUS_LABEL[application.status];
              const statusVariant = bookingInfo
                ? BOOKING_STATUS_BADGE[bookingInfo.booking.status]
                : APPLICATION_STATUS_BADGE[application.status];

              return (
                <TableRow key={application.id}>
                  <TableCell className="font-medium">
                    <Link to={`/portal/my-housing/${application.id}`} className="hover:underline">
                      {caseRef}
                    </Link>
                  </TableCell>
                  <TableCell>{project?.name ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{unit?.unitNo ?? application.unitId}</TableCell>
                  <TableCell>{format(new Date(application.createdAt), "d MMM yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/portal/my-housing/${application.id}`}>View Status</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
