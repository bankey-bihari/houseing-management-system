import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ClipboardList, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { balanceDueDate, outstandingBalance } from "@/domain/calculations";
import type { Application, Booking, PaymentAttempt, PaymentDue } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { formatRupees } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "../mocks/gateway";

type BookingInfo = { booking: Booking; due: PaymentDue; attempt: PaymentAttempt };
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

/**
 * Citizen-facing "My Bookings" (F07-001's saved-draft recovery + F07-004's
 * booking fields, scoped to the logged-in citizen per F06-004) — there's no
 * dedicated screen spec for this list, so it surfaces the same Application/
 * Booking rows the wizard itself creates, joined with unit/project for
 * display. See docs/07-BUILD-SEQUENCE.md.
 */
export function MyBookings() {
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
          title="My Bookings is citizen-only"
          description="Switch to the Citizen identity to view application and booking status."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingApplications || loadingBookings || loadingUnits || loadingProjects;

  if (isLoading || !applications || !bookings || !units || !projects) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </PageContainer>
    );
  }

  const bookingByApplicationId = new Map<string, BookingInfo>(bookings.map((b) => [b.booking.applicationId, b]));

  return (
    <PageContainer>
      <PageHeader
        title="My Bookings"
        description="Track every application from draft to booking, and your payment status."
        actions={
          <Button asChild variant="outline">
            <Link to="/portal/inventory">Browse homes</Link>
          </Button>
        }
      />

      {applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No applications yet"
          description="Browse BDA's published homes and start your first application — it takes just a few minutes."
          action={
            <Button asChild>
              <Link to="/portal/inventory">Browse homes</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {applications.map((application) => {
            const unit = units.find((u) => u.id === application.unitId);
            const project = unit ? projects.find((p) => p.id === unit.projectId) : undefined;
            const bookingInfo = bookingByApplicationId.get(application.id);

            const statusLabel = bookingInfo
              ? BOOKING_STATUS_LABEL[bookingInfo.booking.status]
              : APPLICATION_STATUS_LABEL[application.status];
            const statusVariant = bookingInfo
              ? BOOKING_STATUS_BADGE[bookingInfo.booking.status]
              : APPLICATION_STATUS_BADGE[application.status];
            const outstanding = bookingInfo ? outstandingBalance(bookingInfo.due) : 0;

            return (
              <Card key={application.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-base">
                        {project?.name ?? "Project"} — {unit?.unitNo ?? application.unitId}
                      </CardTitle>
                      <CardDescription>
                        {unit?.propertyType} · Application {application.id}
                      </CardDescription>
                    </div>
                    <Badge variant={statusVariant}>{statusLabel}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                    <div>
                      <p className="text-muted-foreground">Applied On</p>
                      <p className="font-medium">{format(new Date(application.createdAt), "d MMM yyyy")}</p>
                    </div>
                    {bookingInfo ? (
                      <>
                        <div>
                          <p className="text-muted-foreground">Booking No.</p>
                          <p className="font-medium">{bookingInfo.booking.id}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Amount Paid</p>
                          <p className="font-medium">
                            {formatRupees(bookingInfo.due.paidAmount)} / {formatRupees(bookingInfo.due.totalPayable)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Balance Due</p>
                          <p className="font-medium">
                            {outstanding > 0
                              ? `${formatRupees(outstanding)} by ${format(balanceDueDate(bookingInfo.booking), "d MMM yyyy")}`
                              : "Fully paid"}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div>
                        <p className="text-muted-foreground">Last Updated</p>
                        <p className="font-medium">{format(new Date(application.updatedAt), "d MMM yyyy")}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="justify-end gap-2 border-t border-border pt-4">
                  {application.status === "draft" ? (
                    <Button asChild size="sm">
                      <Link to={`/portal/applications/new/${application.unitId}/applicant-details`}>Resume Application</Link>
                    </Button>
                  ) : bookingInfo ? (
                    <>
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/portal/applications/new/${application.unitId}/confirmed`}>View Booking</Link>
                      </Button>
                      {bookingInfo.booking.status === "confirmed" ? (
                        <Button asChild size="sm" variant="outline">
                          <Link to={`/portal/cancellations?bookingId=${bookingInfo.booking.id}`}>Request Cancellation</Link>
                        </Button>
                      ) : null}
                    </>
                  ) : application.status === "approved" ? (
                    <Button asChild size="sm">
                      <Link to={`/portal/applications/new/${application.unitId}/payment`}>Complete Payment</Link>
                    </Button>
                  ) : application.status === "rejected" ? (
                    <p className="text-sm text-muted-foreground">
                      This application was not approved — contact Citizen Support for details.
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">Awaiting the next step — check back soon.</p>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
