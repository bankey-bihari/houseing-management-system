import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Building2, LayoutGrid } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Badge, type badgeVariants } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { unitsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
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

function locationLabel(unit: Unit): string {
  if (unit.tower && unit.floor != null) return `Tower ${unit.tower} · Floor ${unit.floor}`;
  if (unit.tower) return `Tower ${unit.tower}`;
  return "—";
}

/** F04-004 — Unit Status Dashboard: current availability across all units, with counts per UnitStatus. */
export function UnitStatusDashboard() {
  const badge = usePermission("04");
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | UnitStatus>("all");
  const [search, setSearch] = useState("");

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units", "status-dashboard"],
    queryFn: unitsGateway.list,
  });

  const projectById = useMemo(() => new Map(projects?.map((p) => [p.id, p])), [projects]);

  const projectScopedUnits = useMemo(
    () => (units ?? []).filter((u) => projectFilter === "all" || u.projectId === projectFilter),
    [units, projectFilter],
  );

  const statusCounts = useMemo(() => {
    const counts = new Map<UnitStatus, number>(STATUS_ORDER.map((s) => [s, 0]));
    for (const unit of projectScopedUnits) {
      counts.set(unit.status, (counts.get(unit.status) ?? 0) + 1);
    }
    return counts;
  }, [projectScopedUnits]);

  const filteredUnits = useMemo(() => {
    const query = search.trim().toLowerCase();
    return projectScopedUnits
      .filter((u) => statusFilter === "all" || u.status === statusFilter)
      .filter((u) => !query || u.unitNo.toLowerCase().includes(query))
      .sort((a, b) => a.unitNo.localeCompare(b.unitNo));
  }, [projectScopedUnits, statusFilter, search]);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={LayoutGrid}
          title="Unit Status Dashboard not available"
          description="This identity has no access to Module 04 — switch identities to view unit status."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingProjects || loadingUnits;

  const projectFilterDef: FilterDef = {
    id: "project",
    label: "Project",
    value: projectFilter,
    onChange: setProjectFilter,
    options: [
      { value: "all", label: "All projects" },
      ...(projects ?? []).map((p) => ({ value: p.id, label: p.name })),
    ],
  };
  const statusFilterDef: FilterDef = {
    id: "status",
    label: "Status",
    value: statusFilter,
    onChange: (value) => setStatusFilter(value as "all" | UnitStatus),
    options: [
      { value: "all", label: "All statuses" },
      ...STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
    ],
  };

  return (
    <PageContainer>
      <PageHeader
        title="Unit Status Dashboard"
        description="Current availability across all units and counts per lifecycle status — F04-004."
      />

      {isLoading || !units ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            aria-pressed={statusFilter === "all"}
            className="text-left"
          >
            <Card
              className={
                statusFilter === "all" ? "ring-2 ring-ring transition-shadow" : "transition-shadow hover:shadow-md"
              }
            >
              <CardHeader className="pb-2">
                <CardTitle>
                  <h3 className="text-sm font-medium text-muted-foreground">All Units</h3>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{projectScopedUnits.length}</p>
              </CardContent>
            </Card>
          </button>
          {STATUS_ORDER.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter((current) => (current === status ? "all" : status))}
              aria-pressed={statusFilter === status}
              className="text-left"
            >
              <Card
                className={
                  statusFilter === status
                    ? "ring-2 ring-ring transition-shadow"
                    : "transition-shadow hover:shadow-md"
                }
              >
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-muted-foreground">{STATUS_LABEL[status]}</h3>
                    <Badge
                      variant={STATUS_BADGE[status]}
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full p-0"
                    />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold">{statusCounts.get(status) ?? 0}</p>
                </CardContent>
              </Card>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit number" aria-label="Search units" />
        <FilterBar
          filters={[projectFilterDef, statusFilterDef]}
          onClearAll={() => {
            setProjectFilter("all");
            setStatusFilter("all");
          }}
        />
      </div>

      {isLoading || !units ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredUnits.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No units match these filters"
          description="Adjust the project, status, or search filters above."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit No.</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Property Type</TableHead>
              <TableHead>Tower/Floor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Listed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUnits.map((unit) => (
              <TableRow key={unit.id}>
                <TableCell className="font-medium">{unit.unitNo}</TableCell>
                <TableCell className="text-muted-foreground">
                  {projectById.get(unit.projectId)?.name ?? "—"}
                </TableCell>
                <TableCell className="text-muted-foreground">{unit.propertyType}</TableCell>
                <TableCell className="text-muted-foreground">{locationLabel(unit)}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE[unit.status]}>{STATUS_LABEL[unit.status]}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{format(new Date(unit.listedDate), "d MMM yyyy")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
