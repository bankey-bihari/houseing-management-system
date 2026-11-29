import type { RouteObject } from "react-router-dom";
import { Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Placeholder } from "./screens/Placeholder";
import { MyBookings } from "./screens/MyBookings";
import { VerificationQueue } from "./screens/VerificationQueue";
import { BookingRegister } from "./screens/BookingRegister";
import { BookingDetail } from "./screens/BookingDetail";
import { ContentionResolution } from "./screens/ContentionResolution";
import { BookingConfirmationReceipt } from "./screens/BookingConfirmationReceipt";
import { SelectPropertyStep } from "./screens/SelectPropertyStep";
import { ApplicantDetailsStep } from "./screens/ApplicantDetailsStep";
import { AssistedApplicationEntry } from "./screens/AssistedApplicationEntry";
import { ReviewStep } from "./screens/ReviewStep";
import { PaymentStep } from "./screens/PaymentStep";
import { BookingConfirmedStep } from "./screens/BookingConfirmedStep";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { PageContainer } from "@/shared/components/PageContainer";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { useIdentity } from "@/auth/IdentityProvider";

/** This module's routes are mounted at both `/portal/applications` (citizen) and
 * `/console/applications` (officer) — the index route branches on identity so each
 * shell lands on its own screen: My Bookings for citizens, the Verification Queue
 * (F07-003) for officers. */
function ApplicationsIndex() {
  const { identity } = useIdentity();
  return identity.kind === "citizen" ? <MyBookings /> : <VerificationQueue />;
}

/** `/portal/applications/new/:unitId` — legacy unit-scoped link; resolves the unit's project and jumps into Step 1 with it preselected. */
function WizardEntry() {
  const { unitId } = useParams<{ unitId: string }>();
  const { data: unit, isLoading } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId,
  });

  if (isLoading || !unit) {
    return (
      <PageContainer>
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  return <Navigate to={`/portal/applications/new/${unit.projectId}/select-property?unit=${unit.id}`} replace />;
}

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <ApplicationsIndex /> },
  { path: "bookings", element: <BookingRegister /> },
  { path: "bookings/:bookingId", element: <BookingDetail /> },
  { path: "bookings/:bookingId/confirmation", element: <BookingConfirmationReceipt /> },
  { path: "exceptions", element: <ContentionResolution /> },
  { path: "assisted-entry", element: <AssistedApplicationEntry /> },
  { path: "new/:unitId", element: <WizardEntry /> },
  { path: "new/:projectId/select-property", element: <SelectPropertyStep /> },
  { path: "new/:unitId/applicant-details", element: <ApplicantDetailsStep /> },
  { path: "new/:unitId/review", element: <ReviewStep /> },
  { path: "new/:unitId/payment", element: <PaymentStep /> },
  { path: "new/:unitId/confirmed", element: <BookingConfirmedStep /> },
  { path: "*", element: <Placeholder /> },
];
