import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, FilePenLine, FileQuestion, FileText, FolderOpen, History, Pencil, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge, type badgeVariants } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

import { unitsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { totalCost, pricePerSqft } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import type { Unit, UnitStatus } from "@/domain/types";
import type { VariantProps } from "class-variance-authority";

type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];

/** Lifecycle order (F04-004 Workflow) — draft through possession, with the cancellation/refund branch last. */
const STATUS_ORDER: UnitStatus[] = [
  "draft",
  "available",
  "booked",
  "payment-in-progress",
  "allotted",
  "registered",
  "possessed",
  "cancelled",
  "refunded",
];

const STATUS_LABEL: Record<UnitStatus, string> = {
  draft: "Draft",
  available: "Available",
  booked: "Booked",
  "payment-in-progress": "Payment In Progress",
  allotted: "Allotted",
  registered: "Registered",
  possessed: "Possessed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const STATUS_BADGE: Record<UnitStatus, BadgeVariant> = {
  draft: "outline",
  available: "create",
  booked: "approve",
  "payment-in-progress": "approve",
  allotted: "secondary",
  registered: "default",
  possessed: "full",
  cancelled: "destructive",
  refunded: "outline",
};

function propertyTypeLabel(unit: Unit): "Flat" | "Villa" {
  return unit.propertyType.includes("Villa") ? "Villa" : "Flat";
}

function locationLabel(unit: Unit): string {
  if (unit.tower && unit.floor != null) return `Tower ${unit.tower} · Floor ${unit.floor}`;
  if (unit.tower) return `Tower ${unit.tower}`;
  return "—";
}

const REGISTER_PATH = "/console/units";

/** F04-001 — Unit Detail: summary view with tabs into pricing / documents / status. */
export function UnitDetailOfficer() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const badge = usePermission("04");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const canEdit = badge === "F";

  const { data: unit, isLoading } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId && canView,
  });

  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit && canView,
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Unit Detail not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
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

  if (!unit) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit not found"
          description={`No unit exists with reference ${unitId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  // Highest version per lineageId is the current copy — derived here, never stored (F04-003).
  const currentDocuments = [...unit.documents]
    .sort((a, b) => b.version - a.version)
    .filter((doc, index, all) => all.findIndex((d) => d.lineageId === doc.lineageId) === index);

  return (
    <PageContainer>
      <PageHeader
        title={unit.unitNo}
        description={`${unit.id} — F04-001 unit summary.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canEdit && project?.status === "published" ? (
              <Button asChild variant="outline" size="sm">
                <Link to="change-request">
                  <FilePenLine />
                  Propose Change
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline" size="sm">
              <Link to={REGISTER_PATH}>
                <ArrowLeft />
                Back to Unit Register
              </Link>
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Key Facts</CardTitle>
            <Badge variant={STATUS_BADGE[unit.status]} className="capitalize">
              {STATUS_LABEL[unit.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Project</dt>
            <dd className="font-medium">{project?.name ?? "—"}</dd>
            <dt className="text-muted-foreground">Type</dt>
            <dd className="font-medium">
              {propertyTypeLabel(unit)} · {unit.propertyType}
            </dd>
            <dt className="text-muted-foreground">Location</dt>
            <dd className="font-medium">{locationLabel(unit)}</dd>
            <dt className="text-muted-foreground">Construction Status</dt>
            <dd className="font-medium">{unit.constructionStatus}</dd>
            <dt className="text-muted-foreground">Carpet Area</dt>
            <dd className="font-tabular font-medium">{unit.areas.carpet} sqft</dd>
            <dt className="text-muted-foreground">Built-up Area</dt>
            <dd className="font-tabular font-medium">{unit.areas.builtUp} sqft</dd>
            <dt className="text-muted-foreground">Facing</dt>
            <dd className="font-medium">{unit.facing ?? "—"}</dd>
            <dt className="text-muted-foreground">Parking</dt>
            <dd className="font-medium">{unit.layout.parking}</dd>
          </dl>
        </CardContent>
      </Card>

      <Tabs defaultValue="pricing">
        <TabsList>
          <TabsTrigger value="pricing">Pricing</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="status">Status</TabsTrigger>
        </TabsList>

        <TabsContent value="pricing" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Pricing &amp; Charges</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
                <dt className="text-muted-foreground">Base Price</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.basePrice)}</dd>
                <dt className="text-muted-foreground">Booking Amount</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.bookingAmount)}</dd>
                <dt className="text-muted-foreground">GST</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.gst)}</dd>
                <dt className="text-muted-foreground">Registration Charge</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.registrationCharge)}</dd>
                <dt className="text-muted-foreground">Maintenance Charge</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.maintenanceCharge)}</dd>
                <dt className="text-muted-foreground">Other Charges</dt>
                <dd className="font-tabular font-medium">{formatRupees(unit.pricing.otherCharges)}</dd>
                <dt className="text-muted-foreground">Price / sqft</dt>
                <dd className="font-tabular font-medium">{formatRupees(pricePerSqft(unit))}</dd>
                <dt className="text-muted-foreground">Total Cost</dt>
                <dd className="font-tabular font-semibold">{formatRupees(totalCost(unit.pricing))}</dd>
              </dl>
              {canEdit ? (
                <div>
                  <Button asChild variant="outline" size="sm">
                    <Link to="pricing">
                      <Pencil />
                      Edit Pricing &amp; Charges
                    </Link>
                  </Button>
                </div>
              ) : null}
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

        <TabsContent value="status" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <CardTitle>Current Status</CardTitle>
                <Badge variant={STATUS_BADGE[unit.status]} className="capitalize">
                  {STATUS_LABEL[unit.status]}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Lifecycle (F04-004): {STATUS_ORDER.filter((s) => s !== "cancelled" && s !== "refunded")
                  .map((s) => STATUS_LABEL[s])
                  .join(" → ")}
                . Cancelled/refunded are side states reachable from any point in the lifecycle rather than a
                terminal step in the main sequence.
              </p>
              <div>
                <Button asChild variant="outline" size="sm">
                  <Link to="status-history">
                    <History />
                    View Full Status Timeline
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
