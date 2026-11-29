import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Clock, Rocket } from "lucide-react";
import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar } from "@/shared/components/FilterBar";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { totalCost } from "@/domain/calculations";
import { getRecentlyViewed } from "../mocks/recentlyViewed";
import { UnitCoverCard } from "../components/UnitCoverCard";
import { CompareBar } from "../components/CompareBar";
import type { Unit } from "@/domain/types";

const MAX_COMPARE = 3;

/** Budget brackets — Indian real-estate/government listings filter by band, not a slider. */
const BUDGET_BRACKETS = [
  { value: "all", label: "Any budget", min: 0, max: Infinity },
  { value: "u50", label: "Under ₹50 Lakh", min: 0, max: 50_00_000 },
  { value: "50-80", label: "₹50 L – ₹80 L", min: 50_00_000, max: 80_00_000 },
  { value: "80-100", label: "₹80 L – ₹1 Cr", min: 80_00_000, max: 1_00_00_000 },
  { value: "above100", label: "Above ₹1 Crore", min: 1_00_00_000, max: Infinity },
];

const AREA_BRACKETS = [
  { value: "all", label: "Any size", min: 0, max: Infinity },
  { value: "u900", label: "Under 900 sq.ft", min: 0, max: 900 },
  { value: "900-1500", label: "900 – 1500 sq.ft", min: 900, max: 1500 },
  { value: "above1500", label: "Above 1500 sq.ft", min: 1500, max: Infinity },
];

function CardGridSkeleton({ count }: { count: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-56 w-full" />
      ))}
    </div>
  );
}

/**
 * F06-003 — Published Inventory Search & Compare, post-login version.
 * Adds three personalized rails (Suggestions/Recently Viewed/Newly Added) on
 * top of the public InventoryBrowse screen, since personalization requires
 * an authenticated, ownership-scoped citizen (F06-004) — the unauthenticated
 * /explore route keeps the simpler InventoryBrowse.
 */
export function PortalExplore() {
  const { identity } = useIdentity();
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("all");
  const [bhk, setBhk] = useState("all");
  const [budget, setBudget] = useState("all");
  const [area, setArea] = useState("all");
  const [compareIds, setCompareIds] = useState<string[]>([]);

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
  const isLoading = loadingProjects || loadingUnits;

  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const publishedIds = useMemo(() => new Set((projects ?? []).map((p) => p.id)), [projects]);
  const publishedUnits = useMemo(
    () => (units ?? []).filter((u) => publishedIds.has(u.projectId)),
    [units, publishedIds],
  );

  const zoneOptions = useMemo(() => {
    const zones = Array.from(new Set((projects ?? []).map((p) => p.location.zone))).sort();
    return [{ label: "All locations", value: "all" }, ...zones.map((z) => ({ label: z, value: z }))];
  }, [projects]);

  const bhkOptions = useMemo(() => {
    const types = Array.from(new Set(publishedUnits.map((u) => u.propertyType))).sort();
    return [{ label: "All configurations", value: "all" }, ...types.map((t) => ({ label: t, value: t }))];
  }, [publishedUnits]);

  const budgetBracket = BUDGET_BRACKETS.find((b) => b.value === budget) ?? BUDGET_BRACKETS[0];
  const areaBracket = AREA_BRACKETS.find((b) => b.value === area) ?? AREA_BRACKETS[0];

  const filteredUnits = useMemo(() => {
    const query = search.trim().toLowerCase();
    return publishedUnits.filter((u) => {
      const project = projectById.get(u.projectId);
      if (zone !== "all" && project?.location.zone !== zone) return false;
      if (bhk !== "all" && u.propertyType !== bhk) return false;
      const cost = totalCost(u.pricing);
      if (cost < budgetBracket.min || cost >= budgetBracket.max) return false;
      if (u.areas.carpet < areaBracket.min || u.areas.carpet >= areaBracket.max) return false;
      if (query) {
        const haystack = `${u.id} ${u.unitNo} ${project?.name ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [publishedUnits, projectById, zone, bhk, budgetBracket, areaBracket, search]);

  const recentlyViewedUnits = useMemo(() => {
    if (!identity.citizenId) return [];
    const recentIds = getRecentlyViewed(identity.citizenId);
    return recentIds
      .map((id) => publishedUnits.find((u) => u.id === id))
      .filter((u): u is Unit => !!u)
      .slice(0, 4);
  }, [identity.citizenId, publishedUnits]);

  const suggestions = useMemo(() => {
    const availableUnits = publishedUnits.filter((u) => u.status === "available");
    if (recentlyViewedUnits.length === 0) {
      return {
        title: "Popular affordable homes",
        description: "No browsing history yet — starting with BDA's most affordable available homes.",
        units: [...availableUnits].sort((a, b) => totalCost(a.pricing) - totalCost(b.pricing)).slice(0, 4),
      };
    }
    const viewedProjectIds = new Set(recentlyViewedUnits.map((u) => u.projectId));
    const viewedTypes = new Set(recentlyViewedUnits.map((u) => u.propertyType));
    const viewedIds = new Set(recentlyViewedUnits.map((u) => u.id));
    const unseen = availableUnits.filter((u) => !viewedIds.has(u.id));
    const scored = unseen
      .map((u) => ({
        unit: u,
        score: (viewedProjectIds.has(u.projectId) ? 2 : 0) + (viewedTypes.has(u.propertyType) ? 1 : 0),
      }))
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score || totalCost(a.unit.pricing) - totalCost(b.unit.pricing));
    const ranked = scored.length > 0
      ? scored.map((s) => s.unit)
      : [...unseen].sort((a, b) => totalCost(a.pricing) - totalCost(b.pricing));
    return {
      title: "Recommended for you",
      description: "Based on the homes and projects you've viewed recently.",
      units: ranked.slice(0, 4),
    };
  }, [publishedUnits, recentlyViewedUnits]);

  const newlyAdded = useMemo(
    () => [...publishedUnits].sort((a, b) => b.listedDate.localeCompare(a.listedDate)).slice(0, 4),
    [publishedUnits],
  );

  return (
    <PageContainer className={compareIds.length > 0 ? "pb-24" : undefined}>
      <PageHeader
        title="Explore Homes"
        description="Search, compare, and shortlist BDA's published housing inventory."
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by unit ID, unit number, or project name"
          aria-label="Search homes"
        />
        <FilterBar
          filters={[
            { id: "zone", label: "Location", value: zone, onChange: setZone, options: zoneOptions },
            { id: "bhk", label: "Configuration", value: bhk, onChange: setBhk, options: bhkOptions },
            {
              id: "budget",
              label: "Budget",
              value: budget,
              onChange: setBudget,
              options: BUDGET_BRACKETS.map(({ value, label }) => ({ value, label })),
            },
            {
              id: "area",
              label: "Area",
              value: area,
              onChange: setArea,
              options: AREA_BRACKETS.map(({ value, label }) => ({ value, label })),
            },
          ]}
          onClearAll={() => {
            setSearch("");
            setZone("all");
            setBhk("all");
            setBudget("all");
            setArea("all");
          }}
        />
      </div>

      {isLoading ? (
        <CardGridSkeleton count={4} />
      ) : (
        <>
          {suggestions.units.length > 0 ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Sparkles aria-hidden className="size-4 text-primary" />
                <h2 className="text-lg font-semibold tracking-tight">{suggestions.title}</h2>
              </div>
              <p className="text-sm text-muted-foreground">{suggestions.description}</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {suggestions.units.map((u) => (
                  <UnitCoverCard
                    key={u.id}
                    unit={u}
                    project={projectById.get(u.projectId)}
                    detailHref={`/portal/units/${u.id}`}
                    tag="Suggested"
                  />
                ))}
              </div>
            </section>
          ) : null}

          {recentlyViewedUnits.length > 0 ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Clock aria-hidden className="size-4 text-muted-foreground" />
                <h2 className="text-lg font-semibold tracking-tight">Recently viewed</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {recentlyViewedUnits.map((u) => (
                  <UnitCoverCard
                    key={u.id}
                    unit={u}
                    project={projectById.get(u.projectId)}
                    detailHref={`/portal/units/${u.id}`}
                    tag="Viewed"
                  />
                ))}
              </div>
            </section>
          ) : null}

          {newlyAdded.length > 0 ? (
            <section className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Rocket aria-hidden className="size-4 text-secondary" />
                <h2 className="text-lg font-semibold tracking-tight">Newly added</h2>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {newlyAdded.map((u) => (
                  <UnitCoverCard
                    key={u.id}
                    unit={u}
                    project={projectById.get(u.projectId)}
                    detailHref={`/portal/units/${u.id}`}
                    tag="New"
                  />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <div className="flex flex-col gap-4 border-t border-border pt-8">
        <PageHeader
          title="All published homes"
          description={
            isLoading
              ? "Loading inventory…"
              : `${filteredUnits.length} home${filteredUnits.length === 1 ? "" : "s"} match your filters.`
          }
        />

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-56 w-full" />
            ))}
          </div>
        ) : filteredUnits.length === 0 ? (
          <EmptyState
            title="No homes match these filters"
            description="Try widening your budget, area, or configuration filters."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredUnits.map((u) => (
              <UnitCoverCard
                key={u.id}
                unit={u}
                project={projectById.get(u.projectId)}
                detailHref={`/portal/units/${u.id}`}
                compareSelected={compareIds.includes(u.id)}
                compareDisabled={compareIds.length >= MAX_COMPARE && !compareIds.includes(u.id)}
                onCompareToggle={toggleCompare}
              />
            ))}
          </div>
        )}
      </div>

      <CompareBar
        selectedCount={compareIds.length}
        maxCount={MAX_COMPARE}
        onClear={() => setCompareIds([])}
        compareHref={`/portal/inventory/compare?units=${compareIds.join(",")}`}
      />
    </PageContainer>
  );
}
