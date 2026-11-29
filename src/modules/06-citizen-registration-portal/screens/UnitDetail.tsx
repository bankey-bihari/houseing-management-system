import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  BedDouble,
  Bath,
  Car,
  Compass,
  DoorOpen,
  Building2,
  Ruler,
  MapPin,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { totalCost, pricePerSqft } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import { getUnitGallery } from "@/shared/assets/unitGallery";
import { recordUnitView } from "../mocks/recentlyViewed";

/** F06-003 — Published Inventory Search & Compare: Unit Detail. */
export function UnitDetail({
  backHref = "/explore",
  ctaMode = "portal",
}: {
  backHref?: string;
  ctaMode?: "portal" | "public";
}) {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const [activeImage, setActiveImage] = useState(0);

  const { data: unit, isLoading } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  useEffect(() => {
    if (ctaMode === "portal" && identity.citizenId && unitId) {
      recordUnitView(identity.citizenId, unitId);
    }
  }, [ctaMode, identity.citizenId, unitId]);

  useEffect(() => {
    setActiveImage(0);
  }, [unitId]);

  if (isLoading || !unit) {
    return (
      <PageContainer>
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const gallery = getUnitGallery(unit.propertyType);

  const priceRows: [string, number][] = [
    ["Base price", unit.pricing.basePrice],
    ["Booking amount", unit.pricing.bookingAmount],
    ["GST", unit.pricing.gst],
    ["Registration charge", unit.pricing.registrationCharge],
    ["Maintenance charge", unit.pricing.maintenanceCharge],
    ["Other charges", unit.pricing.otherCharges],
  ];

  const keyFacts: { icon: typeof BedDouble; label: string; value: string }[] = [
    { icon: BedDouble, label: "Bedrooms", value: String(unit.layout.bedrooms) },
    { icon: Bath, label: "Bathrooms", value: String(unit.layout.bathrooms) },
    { icon: DoorOpen, label: "Balconies", value: String(unit.layout.balconies) },
    { icon: Ruler, label: "Carpet area", value: `${unit.areas.carpet} sq.ft` },
    { icon: Car, label: "Parking", value: unit.layout.parking },
    {
      icon: Building2,
      label: "Floor",
      value: unit.tower ? `Tower ${unit.tower}, Floor ${unit.floor}` : "Standalone villa",
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={`Unit ${unit.unitNo}`}
        description={
          project ? `${project.name} · ${project.location.zone}, ${project.location.city}` : undefined
        }
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={backHref}>← Back to browse</Link>
          </Button>
        }
      />

      <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row">
        <div className="flex gap-2 sm:w-20 sm:flex-col">
          {gallery.map((image, index) => (
            <button
              key={image.alt}
              type="button"
              onClick={() => setActiveImage(index)}
              className={`aspect-square shrink-0 overflow-hidden rounded-md border transition-all ${
                index === activeImage ? "ring-2 ring-primary" : "opacity-70 hover:opacity-100"
              }`}
            >
              <img src={image.src} alt={image.alt} className="size-full object-cover" />
            </button>
          ))}
        </div>
        <Card className="min-w-0 flex-1 basis-1/2 gap-0 overflow-hidden p-0">
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
            <img
              src={gallery[activeImage].src}
              alt={`${unit.unitNo} — ${gallery[activeImage].alt}`}
              className="size-full object-cover"
            />
            <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
              <Badge variant="outline" className="border-none bg-background text-foreground shadow-sm">
                {unit.propertyType}
              </Badge>
              <Badge
                variant={unit.status === "available" ? "create" : "outline"}
                className={
                  unit.status === "available" ? "shadow-sm" : "border-none bg-background text-foreground shadow-sm"
                }
              >
                {unit.status}
              </Badge>
            </div>
          </div>
        </Card>

        <Card className="flex min-w-0 flex-1 basis-1/2 flex-col">
          <CardContent className="grid flex-1 grid-cols-2 gap-4">
            {keyFacts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-2">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted">
                  <Icon aria-hidden className="size-4 text-muted-foreground" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="truncate text-sm font-medium">{value}</p>
                </div>
              </div>
            ))}
          </CardContent>
          <div className="mt-auto px-6 pb-6">
            {ctaMode === "public" && unit.status === "available" ? (
              <Button asChild className="w-fit">
                <Link to="/citizen/login">Apply now →</Link>
              </Button>
            ) : unit.status === "available" ? (
              <Button asChild className="w-fit">
                <Link to={`/portal/applications/new/${unit.projectId}/select-property?unit=${unit.id}`}>
                  Apply now →
                </Link>
              </Button>
            ) : (
              <Button disabled className="w-fit">
                Not currently available
              </Button>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Unit details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type</span>
              <span>{unit.propertyType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Carpet area</span>
              <span className="font-tabular">{unit.areas.carpet} sq.ft</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Built-up area</span>
              <span className="font-tabular">{unit.areas.builtUp} sq.ft</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Price per sq.ft</span>
              <span className="font-tabular">{formatRupees(pricePerSqft(unit))}</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1 text-muted-foreground">
                <Compass aria-hidden className="size-3.5" /> Facing
              </span>
              <span>{unit.facing ?? "—"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Construction status</span>
              <span>{unit.constructionStatus}</span>
            </div>
          </CardContent>
        </Card>

        {project ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin aria-hidden className="size-4 text-muted-foreground" />
                Project &amp; location
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Project</span>
                <span>{project.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Zone</span>
                <span>{project.location.zone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">City</span>
                <span>
                  {project.location.city}
                  {project.location.phase ? ` · Phase ${project.location.phase}` : ""}
                </span>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles aria-hidden className="size-4 text-muted-foreground" />
              In this home
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {unit.amenities.map((amenity) => (
              <Badge key={amenity} variant="outline" className="gap-1 py-1">
                <CheckCircle2 aria-hidden className="size-3.5 text-badge-approve" />
                {amenity}
              </Badge>
            ))}
          </CardContent>
        </Card>

        {project?.amenities.length ? (
          <Card>
            <CardHeader>
              <CardTitle>Society amenities</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {project.amenities.map((amenity) => (
                <Badge key={amenity} variant="outline" className="gap-1 py-1">
                  <CheckCircle2 aria-hidden className="size-3.5 text-badge-approve" />
                  {amenity}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Price breakdown</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm font-tabular">
            {priceRows.map(([label, value]) => (
              <div key={label} className="flex justify-between">
                <span className="text-muted-foreground">{label}</span>
                <span>{formatRupees(value)}</span>
              </div>
            ))}
            <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-semibold">
              <span>Total cost</span>
              <span>{formatRupees(totalCost(unit.pricing))}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {ctaMode === "public" && unit.status === "available" ? (
        <Button asChild className="w-fit">
          <Link to="/citizen/login">Login to Book This Home →</Link>
        </Button>
      ) : unit.status === "available" ? (
        <Button asChild className="w-fit">
          <Link to={`/portal/applications/new/${unit.projectId}/select-property?unit=${unit.id}`}>
            Apply for this unit →
          </Link>
        </Button>
      ) : (
        <Button disabled className="w-fit">
          Not currently available
        </Button>
      )}
    </PageContainer>
  );
}
