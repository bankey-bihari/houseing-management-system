import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Building2,
  ClipboardList,
  Hammer,
  Home,
  Hourglass,
  ShieldOff,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { getBadge, MODULE_META, type ModuleId } from "@/auth/permissions.config";
import type { Project, Unit } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar } from "@/shared/components/FilterBar";
import { KpiCard } from "@/shared/components/KpiCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/components/ui/chart";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { loadFilterContext, saveFilterContext, type DashboardFilter } from "./AnalyticsShell";

/**
 * F14-003 — Engineering Dashboard: project development/approval and
 * inventory-readiness view for the Engineering Section (roles-in-module.md:
 * "construction/progress indicators, drill-through to project/unit
 * records. No GIS platform included."). Reads only Modules 03/04 gateways —
 * every figure is aggregated at render time, nothing here is stored or
 * mutates a source record (module-wide rule in roles-in-module.md).
 */

const PROJECT_STATUS_LABEL: Record<Project["status"], string> = {
  draft: "Draft",
  "pending-approval": "Pending approval",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

const PROJECT_STATUS_CONFIG = {
  draft: { label: "Draft", color: "var(--chart-3)" },
  "pending-approval": { label: "Pending approval", color: "var(--chart-1)" },
  approved: { label: "Approved", color: "var(--chart-2)" },
  published: { label: "Published", color: "var(--chart-4)" },
  archived: { label: "Archived", color: "var(--chart-5)" },
} satisfies ChartConfig;

const CONSTRUCTION_CONFIG = {
  readyToMove: { label: "Ready to move", color: "var(--chart-2)" },
  underConstruction: { label: "Under construction", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function EngineeringDashboard() {
  const { identity } = useIdentity();
  const badge = usePermission("14");

  const [filter, setFilter] = useState<DashboardFilter>(() => loadFilterContext(identity));
  useEffect(() => setFilter(loadFilterContext(identity)), [identity]);

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["analytics", "projects"],
    queryFn: () => projectsGateway.list(),
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["analytics", "units"],
    queryFn: () => unitsGateway.list(),
  });

  // Engineering Officer owns this view; Super Admin/Auditor read every
  // dashboard the same way they read every other Module 14 view
  // (roles-in-module.md).
  const authorized =
    badge !== "—" &&
    (identity.kind === "engineeringOfficer" || identity.kind === "superAdmin" || identity.kind === "auditor");

  const patchFilter = (patch: Partial<DashboardFilter>) => {
    const next = { ...filter, ...patch };
    setFilter(next);
    saveFilterContext(identity, next);
  };

  const zones = useMemo(
    () => [...new Set((projects ?? []).map((p) => p.location.zone))].sort(),
    [projects],
  );

  const zoneProjects = useMemo(
    () => (projects ?? []).filter((p) => !filter.zone || p.location.zone === filter.zone),
    [projects, filter.zone],
  );
  const activeProject = zoneProjects.find((p) => p.id === filter.projectId);

  const [statusFilter, setStatusFilter] = useState<Project["status"] | "all">("all");
  const scopedProjects = useMemo(
    () =>
      (activeProject ? [activeProject] : zoneProjects).filter(
        (p) => statusFilter === "all" || p.status === statusFilter,
      ),
    [activeProject, zoneProjects, statusFilter],
  );

  const projectScope = useMemo(() => new Set(scopedProjects.map((p) => p.id)), [scopedProjects]);
  const scopedUnits = useMemo(
    () => (units ?? []).filter((u) => projectScope.has(u.projectId)),
    [units, projectScope],
  );

  const kpis = useMemo(() => {
    const projectCount = (statuses: Project["status"][]) =>
      scopedProjects.filter((p) => statuses.includes(p.status)).length;
    const unitCount = (predicate: (u: Unit) => boolean) => scopedUnits.filter(predicate).length;

    return {
      pipeline: projectCount(["draft", "pending-approval"]),
      pendingApproval: projectCount(["pending-approval"]),
      approved: projectCount(["approved"]),
      published: projectCount(["published"]),
      readyToMove: unitCount((u) => u.constructionStatus === "Ready to move"),
      underConstruction: unitCount((u) => u.constructionStatus === "Under construction"),
      available: unitCount((u) => u.status === "available"),
    };
  }, [scopedProjects, scopedUnits]);

  const projectStatusSeries = useMemo(
    () =>
      zoneProjects
        .filter((p) => projectScope.has(p.id) || statusFilter === "all")
        .reduce<Record<string, { zone: string } & Record<Project["status"], number>>>((acc, p) => {
          if (!projectScope.has(p.id)) return acc;
          const key = p.location.zone;
          const row =
            acc[key] ??
            (acc[key] = {
              zone: key,
              draft: 0,
              "pending-approval": 0,
              approved: 0,
              published: 0,
              archived: 0,
            });
          row[p.status] += 1;
          return acc;
        }, {}),
    [zoneProjects, projectScope, statusFilter],
  );
  const projectStatusRows = useMemo(() => Object.values(projectStatusSeries), [projectStatusSeries]);

  const constructionSeries = useMemo(
    () =>
      scopedProjects
        .map((project) => {
          const projectUnits = scopedUnits.filter((u) => u.projectId === project.id);
          return {
            project: project.name,
            readyToMove: projectUnits.filter((u) => u.constructionStatus === "Ready to move").length,
            underConstruction: projectUnits.filter((u) => u.constructionStatus === "Under construction").length,
          };
        })
        .filter((row) => row.readyToMove + row.underConstruction > 0),
    [scopedProjects, scopedUnits],
  );

  if (!authorized) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Engineering Dashboard is limited to the Engineering Section"
          description="This view is owned by the Engineering Officer (Auditor reads it read-only). Open Analytics from the sidebar to land on your role's authorized view."
        />
      </PageContainer>
    );
  }

  // Drill-through stays authorized: a register link renders only when the
  // matrix gives the current identity access to that module (F14-003).
  const drill = (moduleId: ModuleId): string | undefined =>
    getBadge(moduleId, identity.kind) === "—" ? undefined : `/console/${MODULE_META[moduleId].path}`;

  const loading = loadingProjects || loadingUnits;

  return (
    <PageContainer>
      <PageHeader
        title="Engineering Dashboard"
        description="Project development, approval, and inventory-readiness indicators — figures aggregate live from the Projects and Units registers."
      />

      <FilterBar
        filters={[
          {
            id: "zone",
            label: "Area / zone",
            value: filter.zone ?? "all",
            onChange: (value) =>
              patchFilter({ zone: value === "all" ? undefined : value, projectId: undefined }),
            options: [
              { value: "all", label: "All areas" },
              ...zones.map((zone) => ({ value: zone, label: zone })),
            ],
          },
          {
            id: "project",
            label: "Project",
            value: activeProject?.id ?? "all",
            onChange: (value) => patchFilter({ projectId: value === "all" ? undefined : value }),
            options: [
              { value: "all", label: "All projects" },
              ...zoneProjects.map((p) => ({ value: p.id, label: p.name })),
            ],
          },
          {
            id: "status",
            label: "Lifecycle status",
            value: statusFilter,
            onChange: (value) => setStatusFilter(value as Project["status"] | "all"),
            options: [
              { value: "all", label: "All statuses" },
              ...(Object.keys(PROJECT_STATUS_LABEL) as Project["status"][]).map((status) => ({
                value: status,
                label: PROJECT_STATUS_LABEL[status],
              })),
            ],
          },
        ]}
        onClearAll={() => {
          patchFilter({ zone: undefined, projectId: undefined });
          setStatusFilter("all");
        }}
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Projects in pipeline"
              value={kpis.pipeline}
              sublabel="Draft or pending approval"
              icon={ClipboardList}
              href={drill("03")}
            />
            <KpiCard
              label="Pending approval"
              value={kpis.pendingApproval}
              sublabel="Awaiting Level 1+ decision"
              icon={Hourglass}
              href={drill("03")}
            />
            <KpiCard
              label="Approved"
              value={kpis.approved}
              sublabel="Awaiting publish"
              icon={BadgeCheck}
              href={drill("03")}
            />
            <KpiCard
              label="Published"
              value={kpis.published}
              sublabel="Citizen-visible projects"
              icon={Building2}
              href={drill("03")}
            />
            <KpiCard
              label="Units in scope"
              value={scopedUnits.length}
              sublabel={`Across ${scopedProjects.length} project(s)`}
              icon={Home}
              href={drill("04")}
            />
            <KpiCard
              label="Ready to move"
              value={kpis.readyToMove}
              sublabel="Construction complete"
              icon={BadgeCheck}
              href={drill("04")}
            />
            <KpiCard
              label="Under construction"
              value={kpis.underConstruction}
              sublabel="Construction in progress"
              icon={Hammer}
              href={drill("04")}
            />
            <KpiCard
              label="Available units"
              value={kpis.available}
              sublabel="Open for booking"
              icon={Home}
              href={drill("04")}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Project status by zone</CardTitle>
                <CardDescription>
                  Development and approval pipeline mix per zone — drill into the Projects register for the
                  record-level view.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {projectStatusRows.length === 0 ? (
                  <EmptyState title="No projects in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={PROJECT_STATUS_CONFIG} className="h-64 w-full">
                    <BarChart data={projectStatusRows}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="zone" tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar dataKey="draft" stackId="projects" fill="var(--color-draft)" />
                      <Bar dataKey="pending-approval" stackId="projects" fill="var(--color-pending-approval)" />
                      <Bar dataKey="approved" stackId="projects" fill="var(--color-approved)" />
                      <Bar dataKey="published" stackId="projects" fill="var(--color-published)" />
                      <Bar
                        dataKey="archived"
                        stackId="projects"
                        fill="var(--color-archived)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Construction status by project</CardTitle>
                <CardDescription>
                  Ready-to-move vs. under-construction unit mix — drill into the Units register for the
                  record-level view.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {constructionSeries.length === 0 ? (
                  <EmptyState title="No units in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={CONSTRUCTION_CONFIG} className="h-64 w-full">
                    <BarChart data={constructionSeries}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="project"
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(name: string) => (name.length > 14 ? `${name.slice(0, 13)}…` : name)}
                      />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar dataKey="readyToMove" stackId="units" fill="var(--color-readyToMove)" />
                      <Bar
                        dataKey="underConstruction"
                        stackId="units"
                        fill="var(--color-underConstruction)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </PageContainer>
  );
}
