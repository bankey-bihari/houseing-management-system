import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { totalCost } from "@/domain/calculations";
import { UnitCoverCard } from "../components/UnitCoverCard";
import { CompareBar } from "../components/CompareBar";

const MAX_COMPARE = 3;
const PAGE_SIZE = 9;

const PRICE_RANGE_BOUNDS: Record<string, [number, number]> = {
  "under-50l": [0, 5_000_000],
  "50l-75l": [5_000_000, 7_500_000],
  "75l-1cr": [7_500_000, 10_000_000],
  "above-1cr": [10_000_000, Infinity],
};

/** F06-003 — Published Inventory Search & Compare: discovery list (List). */
export function InventoryBrowse() {
  const [searchParams] = useSearchParams();
  const searchQuery = searchParams.get("q") ?? "";
  const locationFilter = searchParams.get("location") ?? "all";
  const priceFilter = searchParams.get("price") ?? "all";
  const typeFilter = searchParams.get("type") ?? "all";

  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  function toggleCompare(unitId: string) {
    setCompareIds((prev) => {
      if (prev.includes(unitId)) return prev.filter((id) => id !== unitId);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, unitId];
    });
  }

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects", "published"],
    queryFn: projectsGateway.listPublished,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
  });

  const publishedProjectIds = useMemo(() => new Set(projects?.map((p) => p.id)), [projects]);
  const projectById = useMemo(() => new Map(projects?.map((p) => [p.id, p])), [projects]);

  const filteredUnits = useMemo(() => {
    if (!units) return [];
    const q = searchQuery.trim().toLowerCase();
    const priceBounds = PRICE_RANGE_BOUNDS[priceFilter];
    return units
      .filter((u) => publishedProjectIds.has(u.projectId))
      .filter((u) => projectFilter === "all" || u.projectId === projectFilter)
      .filter((u) => locationFilter === "all" || projectById.get(u.projectId)?.location.zone === locationFilter)
      .filter((u) => {
        if (typeFilter === "all") return true;
        const isVilla = u.propertyType.toLowerCase().includes("villa");
        return typeFilter === "Villa" ? isVilla : !isVilla;
      })
      .filter((u) => {
        if (!priceBounds) return true;
        const cost = totalCost(u.pricing);
        return cost >= priceBounds[0] && cost < priceBounds[1];
      })
      .filter((u) => {
        if (!q) return true;
        const project = projectById.get(u.projectId);
        return (
          project?.name.toLowerCase().includes(q) ||
          project?.location.zone.toLowerCase().includes(q) ||
          u.unitNo.toLowerCase().includes(q)
        );
      });
  }, [units, publishedProjectIds, projectFilter, projectById, locationFilter, typeFilter, priceFilter, searchQuery]);

  const visibleUnits = filteredUnits.slice(0, visibleCount);
  const hasMore = visibleCount < filteredUnits.length;

  const isLoading = loadingProjects || loadingUnits;

  return (
    <PageContainer className={compareIds.length > 0 ? "pb-24" : undefined}>
      <PageHeader
        title="Browse Published Inventory"
        description="Only projects published for citizen visibility appear here — F03-003, F06-003."
        actions={
          <Select
            value={projectFilter}
            onValueChange={(value) => {
              setProjectFilter(value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Filter by project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All published projects</SelectItem>
              {projects?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : visibleUnits.length === 0 ? (
        <EmptyState title="No units match this filter" description="Try a different project or check back later." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleUnits.map((unit) => (
              <UnitCoverCard
                key={unit.id}
                unit={unit}
                project={projectById.get(unit.projectId)}
                detailHref={`/explore/units/${unit.id}`}
                compareSelected={compareIds.includes(unit.id)}
                compareDisabled={compareIds.length >= MAX_COMPARE && !compareIds.includes(unit.id)}
                onCompareToggle={toggleCompare}
              />
            ))}
          </div>
          {hasMore ? (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
                Load more
              </Button>
            </div>
          ) : null}
        </>
      )}

      <CompareBar
        selectedCount={compareIds.length}
        maxCount={MAX_COMPARE}
        onClear={() => setCompareIds([])}
        compareHref={`/portal/inventory/compare?units=${compareIds.join(",")}`}
      />
    </PageContainer>
  );
}
