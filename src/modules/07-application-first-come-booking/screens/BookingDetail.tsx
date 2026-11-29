import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertTriangle, ArrowLeft, Ban, FileQuestion, FileText } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Alert, AlertTitle, AlertDescription } from "@/shared/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { formatRupees } from "@/shared/lib/format";
import { balanceDueDate, outstandingBalance } from "@/domain/calculations";
import type { Booking } from "@/domain/types";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { bookingsGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const STATUS_LABEL: Record<Booking["status"], string> = {
  "pending-payment": "Payment Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

const STATUS_BADGE: Record<Booking["status"], BadgeVariant> = {
  "pending-payment": "approve",
  confirmed: "create",
  cancelled: "destructive",
};

const METHOD_LABEL: Record<string, string> = {
  full: "Full Payment",
  half: "Half Payment",
  "bank-loan": "Bank Loan",
};

/** F07-004 — Booking Detail: linked application/unit context, plus the controlled exception view for payment-received-but-unconfirmed cases. */
export function BookingDetail() {
  const { bookingId } = useParams<{ bookingId: string }>();

  const { data: record, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", bookingId],
    queryFn: () => bookingsGateway.get(bookingId!),
    enabled: !!bookingId,
  });
  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", record?.booking.unitId],
    queryFn: () => unitsGateway.get(record!.booking.unitId),
    enabled: !!record,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  const isLoading = loadingBooking || (!!record && loadingUnit);

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Booking not found"
          description={`No booking exists with reference ${bookingId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Booking Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application, due, attempt } = record;
  const outstanding = outstandingBalance(due);
  // F07-004's controlled exception: the payment settled successfully but the
  // booking was never moved to "confirmed" — flag it instead of silently
  // showing a booking that looks incomplete.
  const isPaymentUnconfirmedException = attempt.status === "success" && booking.status !== "confirmed";

  return (
    <PageContainer>
      <PageHeader
        title={`Booking ${booking.id}`}
        description="Linked application, unit, and payment context — F07-004."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link to="confirmation">
                <FileText />
                Confirmation & Receipt
              </Link>
            </Button>
            {booking.status === "confirmed" ? (
              <Button asChild variant="outline" size="sm">
                <Link to="/portal/cancellations">
                  <Ban />
                  Request Cancellation
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to="..">
                <ArrowLeft />
                Back to Register
              </Link>
            </Button>
          </>
        }
      />

      {isPaymentUnconfirmedException ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>Payment received but booking not confirmed</AlertTitle>
          <AlertDescription>
            Payment {attempt.id} settled successfully, but this booking is still {STATUS_LABEL[booking.status]}.
            Resolve this exception before treating the unit as booked.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Applicant &amp; Unit</CardTitle>
            <Badge variant={STATUS_BADGE[booking.status]}>{STATUS_LABEL[booking.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
            <dt className="text-muted-foreground">Application</dt>
            <dd className="font-medium">{booking.applicationId}</dd>
            <dt className="text-muted-foreground">Mobile</dt>
            <dd className="font-medium">{application?.applicant?.mobile ?? "—"}</dd>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{application?.applicant?.email ?? "—"}</dd>
            <dt className="text-muted-foreground">Project</dt>
            <dd className="font-medium">{project?.name ?? "—"}</dd>
            <dt className="text-muted-foreground">Unit</dt>
            <dd className="font-medium">{unit?.unitNo ?? booking.unitId}</dd>
            <dt className="text-muted-foreground">Unit Type</dt>
            <dd className="font-medium">{unit?.propertyType ?? "—"}</dd>
            <dt className="text-muted-foreground">Unit Status</dt>
            <dd className="font-medium">{unit?.status ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Booking &amp; Balance</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Booking Date</dt>
            <dd className="font-medium">{format(new Date(booking.bookingDate), "d MMM yyyy")}</dd>
            <dt className="text-muted-foreground">Balance Due Date</dt>
            <dd className="font-medium">{format(balanceDueDate(booking), "d MMM yyyy")}</dd>
            <dt className="text-muted-foreground">Balance Due Period</dt>
            <dd className="font-medium">{booking.balanceDuePeriodDays} days</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium">{STATUS_LABEL[booking.status]}</dd>
          </dl>

          <Separator className="my-4" />

          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Amount Paid</dt>
            <dd className="font-tabular font-medium">{formatRupees(due.paidAmount)}</dd>
            <dt className="text-muted-foreground">Total Payable</dt>
            <dd className="font-tabular font-medium">{formatRupees(due.totalPayable)}</dd>
            <dt className="text-muted-foreground">Outstanding</dt>
            <dd className="font-tabular font-medium">{outstanding > 0 ? formatRupees(outstanding) : "Fully paid"}</dd>
            <dt className="text-muted-foreground">Payment Method</dt>
            <dd className="font-medium">{METHOD_LABEL[attempt.method] ?? attempt.method}</dd>
            <dt className="text-muted-foreground">Gateway Reference</dt>
            <dd className="font-medium">{attempt.gatewayRef ?? "—"}</dd>
            <dt className="text-muted-foreground">Payment Status</dt>
            <dd className="font-medium capitalize">{attempt.status}</dd>
          </dl>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
