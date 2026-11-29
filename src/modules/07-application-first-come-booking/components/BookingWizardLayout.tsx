import type { ReactNode } from "react";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import type { Project, Unit } from "@/domain/types";
import { BookingStepper } from "./BookingStepper";
import { SelectedUnitBanner } from "./SelectedUnitBanner";
import { BookingSummaryCard } from "./BookingSummaryCard";
import { NeedHelpCard } from "./NeedHelpCard";
import { useApplicationParkingSlots } from "../hooks/useApplicationParkingSlots";

/** Shared chrome for every step of the "Book Your Home" wizard (F07-001). */
export function BookingWizardLayout({
  currentStep,
  unit,
  project,
  applicationId,
  children,
}: {
  currentStep: number;
  unit: Unit;
  project?: Project;
  applicationId?: string;
  children: ReactNode;
}) {
  const { parkingSlots } = useApplicationParkingSlots(applicationId);

  return (
    <PageContainer>
      <PageHeader title="Book Your Home" description="Follow the steps below to book your preferred property." />
      <BookingStepper currentStep={currentStep} />
      <SelectedUnitBanner
        unit={unit}
        project={project}
        changeHref={`/portal/applications/new/${unit.projectId}/select-property?unit=${unit.id}`}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">{children}</div>
        <div className="flex flex-col gap-6">
          <BookingSummaryCard unit={unit} project={project} parkingSlots={parkingSlots} />
          <NeedHelpCard />
        </div>
      </div>
    </PageContainer>
  );
}
