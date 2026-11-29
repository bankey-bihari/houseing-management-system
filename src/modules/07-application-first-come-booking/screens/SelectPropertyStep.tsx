import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { MapPin, ShieldCheck, Sparkles, Timer, Wallet } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { applicationsGateway } from "../mocks/gateway";
import { getProjectCoverImage } from "@/shared/assets/covers";

import { BookingStepper } from "../components/BookingStepper";
import { TowerFloorPicker } from "../components/TowerFloorPicker";
import { VillaUnitGrid } from "../components/VillaUnitGrid";
import { SelectedUnitPanel } from "../components/SelectedUnitPanel";
import { ParkingSlotPicker } from "../components/ParkingSlotPicker";
import { UnitRoomLayout } from "../components/UnitRoomLayout";
import { BookingSummaryCard } from "../components/BookingSummaryCard";
import { NeedHelpCard } from "../components/NeedHelpCard";
import { BookingTypeSelector } from "../components/BookingTypeSelector";

const WHY_BOOK_WITH_BDA = [
  "Government of Karnataka Undertaking",
  "Transparent & Secure Process",
  "Quality Construction",
  "Timely Possession",
];

/** F07-001 — Online Application Submission: Select Property (wizard step 1). */
export function SelectPropertyStep() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams] = useSearchParams();
  const preselectedUnitId = searchParams.get("unit") ?? undefined;
  const { identity } = useIdentity();
  const navigate = useNavigate();

  const [selectedUnitId, setSelectedUnitId] = useState<string | undefined>(preselectedUnitId);
  const [financingMode, setFinancingMode] = useState<"regular" | "home-loan">("regular");
  const [selectedSlotIds, setSelectedSlotIds] = useState<string[]>([]);
  const [isContinuing, setIsContinuing] = useState(false);

  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => projectsGateway.get(projectId!),
    enabled: !!projectId,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units", "byProject", projectId],
    queryFn: () => unitsGateway.listByProject(projectId!),
    enabled: !!projectId,
  });

  useEffect(() => {
    if (preselectedUnitId) setSelectedUnitId(preselectedUnitId);
  }, [preselectedUnitId]);

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          title="Citizen applicant view"
          description="The booking wizard is completed by the logged-in citizen — switch to the Citizen identity to view this step."
        />
      </PageContainer>
    );
  }

  if (loadingProject || loadingUnits || !project || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const selectedUnit = units.find((u) => u.id === selectedUnitId);
  const hasTowers = units.some((u) => u.tower);
  const canContinue = !!selectedUnit && selectedUnit.status === "available";

  async function handleContinue() {
    if (!selectedUnit || !identity.citizenId) return;
    setIsContinuing(true);
    const draft = await applicationsGateway.getOrCreateDraft(identity.citizenId, selectedUnit.id);
    await applicationsGateway.update(draft.id, { financingMode, parkingSlotIds: selectedSlotIds });
    navigate(`/portal/applications/new/${selectedUnit.id}/applicant-details`);
  }

  return (
    <PageContainer>
      <PageHeader title="Book Your Home" description="Follow the steps below to book your preferred property." />
      <BookingStepper currentStep={1} />

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <img
              src={getProjectCoverImage(project.id, units[0]?.propertyType)}
              alt={`${project.name} — exterior`}
              className="size-16 shrink-0 rounded-md object-cover"
            />
            <div>
              <p className="font-semibold">{project.name}</p>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin aria-hidden className="size-3.5" />
                {project.location.zone}, {project.location.city}
              </p>
              <p className="text-xs text-muted-foreground">{project.type}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>1. Select Your Property</CardTitle>
            </CardHeader>
            <CardContent>
              {units.length === 0 ? (
                <EmptyState title="No units published yet" description="Check back once this project releases inventory." />
              ) : hasTowers ? (
                <TowerFloorPicker
                  units={units}
                  initialUnit={selectedUnit}
                  selectedUnitId={selectedUnitId}
                  onSelectUnit={(u) => setSelectedUnitId(u.id)}
                />
              ) : (
                <VillaUnitGrid units={units} selectedUnitId={selectedUnitId} onSelectUnit={(u) => setSelectedUnitId(u.id)} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Select Booking Type</CardTitle>
            </CardHeader>
            <CardContent>
              <BookingTypeSelector value={financingMode} onChange={setFinancingMode} />
            </CardContent>
          </Card>

          {selectedUnit ? (
            <ParkingSlotPicker
              projectId={project.id}
              tower={selectedUnit.tower}
              selectedSlotIds={selectedSlotIds}
              onToggleSlot={(slotId) =>
                setSelectedSlotIds((prev) =>
                  prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId],
                )
              }
            />
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <SelectedUnitPanel unit={selectedUnit} />
          <UnitRoomLayout unit={selectedUnit} />
          <BookingSummaryCard unit={selectedUnit} project={project} />
          <NeedHelpCard />

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Why book with BDA?</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {WHY_BOOK_WITH_BDA.map((reason, i) => {
                const Icon = [ShieldCheck, Sparkles, Wallet, Timer][i] ?? ShieldCheck;
                return (
                  <p key={reason} className="flex items-center gap-2 text-muted-foreground">
                    <Icon aria-hidden className="size-3.5 shrink-0 text-primary" /> {reason}
                  </p>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="outline">
          <Link to="/portal/inventory">← Back</Link>
        </Button>
        <Button onClick={handleContinue} disabled={!canContinue || isContinuing}>
          {isContinuing ? "Loading…" : "Continue →"}
        </Button>
      </div>
    </PageContainer>
  );
}
