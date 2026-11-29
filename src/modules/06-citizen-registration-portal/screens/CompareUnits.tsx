import { useMemo } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { totalCost, pricePerSqft } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import type { Unit } from "@/domain/types";

const MAX_COMPARE = 3;

interface CompareRow {
  label: string;
  render: (unit: Unit) => ReactNode;
  isBest?: (unit: Unit) => boolean;
}

/**
 * F06-003 — Published Inventory Search & Compare: side-by-side comparison
 * panel for a bounded set (max 3) of units, selected via checkboxes on
 * InventoryBrowse/PortalExplore. Selection travels as a `units` query param
 * rather than persisted state, so the comparison always reflects current
 * published values (F06-003 business rule) instead of a stale snapshot.
 */
export function CompareUnits() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedIds = useMemo(
    () =>
      Array.from(new Set((searchParams.get("units") ?? "").split(",").filter(Boolean))).slice(0, MAX_COMPARE),
    [searchParams],
  );

  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
  });
  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects", "published"],
    queryFn: projectsGateway.listPublished,
  });
  const isLoading = loadingUnits || loadingProjects;

  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);

  const compareUnits = useMemo(() => {
    const byId = new Map((units ?? []).map((u) => [u.id, u]));
    return selectedIds.map((id) => byId.get(id)).filter((u): u is Unit => !!u);
  }, [selectedIds, units]);

  function removeUnit(unitId: string) {
    const next = selectedIds.filter((id) => id !== unitId);
    setSearchParams(next.length > 0 ? { units: next.join(",") } : {});
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (compareUnits.length < 2) {
    return (
      <PageContainer>
        <PageHeader
          title="Compare units"
          description="Select at least two published homes to compare them side by side."
        />
        <EmptyState
          title="Nothing to compare yet"
          description="Go back to browsing and check up to three homes to add them here."
          action={
            <Button asChild size="sm">
              <Link to="/portal/inventory">Browse inventory</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const cheapestId = compareUnits.reduce((best, u) => (totalCost(u.pricing) < totalCost(best.pricing) ? u : best)).id;
  const largestId = compareUnits.reduce((best, u) => (u.areas.carpet > best.areas.carpet ? u : best)).id;

  // F06-003 calculation: "comparison highlights for price, area, BHK, facing, and availability".
  const rows: CompareRow[] = [
    { label: "Project", render: (u) => projectById.get(u.projectId)?.name ?? "—" },
    {
      label: "Location",
      render: (u) => {
        const project = projectById.get(u.projectId);
        return project ? `${project.location.zone}, ${project.location.city}` : "—";
      },
    },
    { label: "Configuration (BHK)", render: (u) => u.propertyType },
    {
      label: "Availability",
      render: (u) => <Badge variant={u.status === "available" ? "create" : "outline"}>{u.status}</Badge>,
      isBest: (u) => u.status === "available",
    },
    {
      label: "Total cost",
      render: (u) => formatRupees(totalCost(u.pricing)),
      isBest: (u) => u.id === cheapestId,
    },
    { label: "Price per sq.ft", render: (u) => formatRupees(pricePerSqft(u)) },
    {
      label: "Carpet area",
      render: (u) => `${u.areas.carpet} sq.ft`,
      isBest: (u) => u.id === largestId,
    },
    { label: "Built-up area", render: (u) => `${u.areas.builtUp} sq.ft` },
    { label: "Facing", render: (u) => u.facing ?? "—" },
    { label: "Bedrooms", render: (u) => String(u.layout.bedrooms) },
    { label: "Bathrooms", render: (u) => String(u.layout.bathrooms) },
    { label: "Balconies", render: (u) => String(u.layout.balconies) },
    { label: "Parking", render: (u) => u.layout.parking },
    { label: "Floor", render: (u) => (u.tower ? `Tower ${u.tower}, Floor ${u.floor}` : "Standalone villa") },
    { label: "Construction status", render: (u) => u.constructionStatus },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Compare units"
        description={`Comparing ${compareUnits.length} of up to ${MAX_COMPARE} published homes — values reflect current published listings.`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/portal/inventory">← Back to browse</Link>
          </Button>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <caption className="sr-only">Side-by-side comparison of selected units</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="w-40 border-b border-border pb-3 text-left align-bottom text-xs font-medium text-muted-foreground"
              >
                Unit
              </th>
              {compareUnits.map((unit) => (
                <th
                  key={unit.id}
                  scope="col"
                  className="min-w-48 border-b border-border px-3 pb-3 text-left align-bottom"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{unit.unitNo}</p>
                      <p className="truncate text-xs font-normal text-muted-foreground">
                        {projectById.get(unit.projectId)?.name ?? "—"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => removeUnit(unit.id)}
                      aria-label={`Remove ${unit.unitNo} from comparison`}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-border last:border-0">
                <th scope="row" className="py-3 pr-3 text-left align-top text-xs font-medium text-muted-foreground">
                  {row.label}
                </th>
                {compareUnits.map((unit) => (
                  <td
                    key={unit.id}
                    className={`px-3 py-3 align-top font-tabular ${
                      row.isBest?.(unit) ? "font-semibold text-badge-approve" : ""
                    }`}
                  >
                    {row.render(unit)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="py-3 pr-3 text-left text-xs font-medium text-muted-foreground">
                Details
              </th>
              {compareUnits.map((unit) => (
                <td key={unit.id} className="px-3 py-3">
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/portal/units/${unit.id}`}>View details</Link>
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </PageContainer>
  );
}
