import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Clock, UserRoundX } from "lucide-react";
import { useEffect } from "react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Separator } from "@/shared/components/ui/separator";
import { Card, CardContent } from "@/shared/components/ui/card";
import { formatRupees } from "@/shared/lib/format";
import { balanceDueDate } from "@/domain/calculations";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "../mocks/gateway";
import { BookingWizardLayout } from "../components/BookingWizardLayout";
import { parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";

const METHOD_LABEL: Record<string, string> = {
  full: "Full Payment",
  half: "Half Payment",
  "bank-loan": "Bank Loan",
};

/** F07-004 / F07-006 — wizard step 5: payment done, unit blocked pending officer verification. */
export function BookingConfirmedStep() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", "draft", identity.citizenId, unitId],
    queryFn: () => applicationsGateway.getOrCreateDraft(identity.citizenId!, unitId!),
    enabled: !!identity.citizenId && !!unitId,
  });
  const { data: record, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", "byApplication", application?.id],
    queryFn: () => bookingsGateway.getByApplicationId(application!.id),
    enabled: !!application,
  });
  const { data: parkingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", record?.booking.parkingSlotIds ?? []],
    queryFn: () => parkingGateway.getParkingSlotsByIds(record!.booking.parkingSlotIds!),
    enabled: !!record?.booking.parkingSlotIds?.length,
  });

  useEffect(() => {
    // Nothing paid yet — send them back to actually pay instead of showing a
    // confirmation for a booking that doesn't exist.
    if (!loadingBooking && application && !record && unitId) {
      navigate(`/portal/applications/new/${unitId}/payment`, { replace: true });
    }
  }, [loadingBooking, application, record, unitId, navigate]);

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen applicant view"
          description="The booking wizard is completed by the logged-in citizen — switch to the Citizen identity to view this step."
        />
      </PageContainer>
    );
  }

  if (loadingUnit || loadingApplication || loadingBooking || !unit || !application || !record) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const { booking, due, attempt } = record;
  const remaining = due.totalPayable - due.paidAmount;

  return (
    <BookingWizardLayout currentStep={5} unit={unit} project={project} applicationId={application.id}>
      <Card>
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-badge-approve/15 text-badge-approve">
            <Clock aria-hidden className="size-9" />
          </div>
          <div>
            <h2 className="text-xl font-semibold">Unit Blocked in Your Name</h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Your payment was successful and unit {unit.unitNo} is now blocked in your name. Our
              officer will verify all your submitted documents — you'll get your booking
              confirmation once verification is complete.
            </p>
          </div>
          <div className="rounded-md bg-muted px-4 py-2 text-sm">
            Booking Reference: <span className="font-tabular font-semibold">{booking.id}</span>
          </div>

          <Separator className="my-2 w-full max-w-sm" />

          <dl className="grid w-full max-w-sm grid-cols-2 gap-y-3 text-left text-sm">
            <dt className="text-muted-foreground">Payment Method</dt>
            <dd className="text-right font-medium">{METHOD_LABEL[attempt.method]}</dd>
            {attempt.method === "bank-loan" && attempt.bankName ? (
              <>
                <dt className="text-muted-foreground">Bank</dt>
                <dd className="text-right font-medium">{attempt.bankName}</dd>
              </>
            ) : null}
            {parkingSlots && parkingSlots.length > 0 ? (
              <>
                <dt className="text-muted-foreground">Parking</dt>
                <dd className="text-right font-medium">
                  {parkingSlots.map((s) => s.slotNo).join(", ")} ({formatRupees(parkingSlotsTotal(parkingSlots))})
                </dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Amount Paid</dt>
            <dd className="font-tabular text-right font-medium">{formatRupees(due.paidAmount)}</dd>
            {remaining > 0 ? (
              <>
                <dt className="text-muted-foreground">Balance (Booking Amount)</dt>
                <dd className="font-tabular text-right font-medium">{formatRupees(remaining)}</dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Balance Due Date</dt>
            <dd className="text-right font-medium">{format(balanceDueDate(booking), "d MMM yyyy")}</dd>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="text-right">
              <Badge variant="approve">Pending Verification</Badge>
            </dd>
          </dl>

          <Button asChild variant="outline" className="mt-2">
            <Link to="/portal">Back to Portal</Link>
          </Button>
        </CardContent>
      </Card>
    </BookingWizardLayout>
  );
}
