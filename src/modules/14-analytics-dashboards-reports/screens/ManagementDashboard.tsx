import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO, subDays } from "date-fns";
import {
  BadgeCheck,
  Ban,
  Building2,
  ClipboardList,
  Home,
  Hourglass,
  IndianRupee,
  ShieldOff,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { getBadge, MODULE_META, type ModuleId } from "@/auth/permissions.config";
import type { Booking, Unit, UnitStatus } from "@/domain/types";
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
import { formatRupeesCompact } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { duesGateway } from "@/modules/08-online-payment-management/mocks/gateway";
import { loadFilterContext, saveFilterContext, type DashboardFilter } from "./AnalyticsShell";

/**
 * F14-002 — Management Dashboard: the Commissioner/senior-authority
 * portfolio view. Every figure is aggregated at render time from the same
 * gateways the source registers read (Business Rule: "KPIs reconcile to
 * underlying BHMS registers; management views do not change source
 * records") — nothing here is stored, and nothing here mutates.
 */

/** Distribution buckets — UnitStatus collapsed to the four executive lifecycle groups. */
const STATUS_BUCKET: Record<UnitStatus, "available" | "pipeline" | "completed" | "cancelled" | "draft"> = {
  draft: "draft",
  available: "available",
  booked: "pipeline",
  "payment-in-progress": "pipeline",
  allotted: "pipeline",
  registered: "completed",
  possessed: "completed",
  cancelled: "cancelled",
  refunded: "cancelled",
};

const TREND_CONFIG = {
  total: { label: "Bookings", color: "var(--chart-1)" },
  confirmed: { label: "Confirmed", color: "var(--chart-2)" },
} satisfies ChartConfig;

const DISTRIBUTION_CONFIG = {
  available: { label: "Available", color: "var(--chart-2)" },
  pipeline: { label: "Sales pipeline", color: "var(--chart-1)" },
  completed: { label: "Registered/Possessed", color: "var(--chart-4)" },
  cancelled: { label: "Cancelled/Refunded", color: "var(--chart-5)" },
} satisfies ChartConfig;

const DATE_PRESETS = [
  { value: "all", label: "All time" },
  { value: "90d", label: "Last 90 days" },
  { value: "180d", label: "Last 180 days" },
] as const;

function presetRange(preset: string): DashboardFilter["dateRange"] {
  const days = preset === "90d" ? 90 : preset === "180d" ? 180 : undefined;
  if (!days) return undefined;
  const to = new Date();
  return { from: format(subDays(to, days), "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") };
}

function inRange(isoDate: string, range: DashboardFilter["dateRange"]): boolean {
  if (!range) return true;
  const day = isoDate.slice(0, 10);
  return day >= range.from && day <= range.to;
}

export function ManagementDashboard() {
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
  const { data: bookingRows, isLoading: loadingBookings } = useQuery({
    queryKey: ["analytics", "bookings"],
    queryFn: () => bookingsGateway.list(),
  });
  const { data: ledger, isLoading: loadingLedger } = useQuery({
    queryKey: ["analytics", "dues"],
    queryFn: () => duesGateway.list(),
  });

  // Which of the matrix's non-"—" identities own this view — docs/01 §5:
  // Super Admin + Approver/senior authority (the additive approver toggle
  // included), plus Auditor who reads every view (roles-in-module.md).
  const authorized =
    badge !== "—" &&
    (identity.kind === "superAdmin" ||
      identity.kind === "approver" ||
      identity.kind === "auditor" ||
      (identity.approverFor?.length ?? 0) > 0);

  const patchFilter = (patch: Partial<DashboardFilter>) => {
    const next = { ...filter, ...patch };
    setFilter(next);
    saveFilterContext(identity, next);
  };

  const zones = useMemo(
    () => [...new Set((projects ?? []).map((p) => p.location.zone))].sort(),
    [projects],
  );

  // Zone narrows the project options; a saved project outside the zone is ignored, not silently kept.
  const zoneProjects = useMemo(
    () => (projects ?? []).filter((p) => !filter.zone || p.location.zone === filter.zone),
    [projects, filter.zone],
  );
  const activeProject = zoneProjects.find((p) => p.id === filter.projectId);
  const projectScope = useMemo(
    () => new Set((activeProject ? [activeProject] : zoneProjects).map((p) => p.id)),
    [activeProject, zoneProjects],
  );

  const scoped = useMemo(() => {
    const scopedUnits = (units ?? []).filter((u) => projectScope.has(u.projectId));
    const unitById = new Map<string, Unit>(scopedUnits.map((u) => [u.id, u]));
    const scopedBookings = (bookingRows ?? [])
      .map((row) => row.booking)
      .filter((b) => unitById.has(b.unitId));
    const scopedLedger = (ledger ?? []).filter((row) => unitById.has(row.booking.unitId));
    return { units: scopedUnits, bookings: scopedBookings, ledger: scopedLedger };
  }, [units, bookingRows, ledger, projectScope]);

  const kpis = useMemo(() => {
    const count = (statuses: UnitStatus[]) =>
      scoped.units.filter((u) => statuses.includes(u.status)).length;

    const periodBookings = scoped.bookings.filter((b) => inRange(b.bookingDate, filter.dateRange));
    // Period-over-period trend: only meaningful when a bounded period is active.
    let bookingTrend: number | undefined;
    if (filter.dateRange) {
      const { from, to } = filter.dateRange;
      const spanDays = Math.max(1, (Date.parse(to) - Date.parse(from)) / 86_400_000);
      const prev = {
        from: format(subDays(parseISO(from), spanDays), "yyyy-MM-dd"),
        to: format(subDays(parseISO(from), 1), "yyyy-MM-dd"),
      };
      const prevCount = scoped.bookings.filter((b) => inRange(b.bookingDate, prev)).length;
      if (prevCount > 0) bookingTrend = (periodBookings.length - prevCount) / prevCount;
    }

    return {
      publishedProjects: zoneProjects.filter((p) => p.status === "published").length,
      available: count(["available"]),
      pipeline: count(["booked", "payment-in-progress", "allotted"]),
      completed: count(["registered", "possessed"]),
      cancelled: count(["cancelled", "refunded"]),
      periodBookings: periodBookings.length,
      bookingTrend,
      // Ledger position is cumulative by nature (paid vs outstanding today),
      // so the date filter scopes flows (bookings/trends), not these balances.
      collected: scoped.ledger.reduce((sum, row) => sum + row.totalPaid, 0),
      outstanding: scoped.ledger.reduce((sum, row) => sum + row.totalOutstanding, 0),
    };
  }, [scoped, zoneProjects, filter.dateRange]);

  const bookingTrendSeries = useMemo(() => {
    const byMonth = new Map<string, { total: number; confirmed: number }>();
    for (const b of scoped.bookings.filter((x: Booking) => inRange(x.bookingDate, filter.dateRange))) {
      const key = b.bookingDate.slice(0, 7);
      const bucket = byMonth.get(key) ?? { total: 0, confirmed: 0 };
      bucket.total += 1;
      if (b.status === "confirmed") bucket.confirmed += 1;
      byMonth.set(key, bucket);
    }
    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, counts]) => ({ month: format(parseISO(`${month}-01`), "MMM yy"), ...counts }));
  }, [scoped.bookings, filter.dateRange]);

  const distributionSeries = useMemo(
    () =>
      zoneProjects
        .filter((p) => projectScope.has(p.id))
        .map((project) => {
          const row = { project: project.name, available: 0, pipeline: 0, completed: 0, cancelled: 0 };
          for (const unit of scoped.units) {
            if (unit.projectId !== project.id) continue;
            const bucket = STATUS_BUCKET[unit.status];
            if (bucket !== "draft") row[bucket] += 1;
          }
          return row;
        })
        .filter((row) => row.available + row.pipeline + row.completed + row.cancelled > 0),
    [zoneProjects, projectScope, scoped.units],
  );

  if (!authorized) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Management Dashboard is limited to senior authority"
          description="This view is owned by the Super Administrator and Approver/senior authority (Auditor reads it read-only). Open Analytics from the sidebar to land on your role's authorized view."
        />
      </PageContainer>
    );
  }

  // Drill-through stays authorized: a register link renders only when the
  // matrix gives the current identity access to that module (F14-002).
  const drill = (moduleId: ModuleId): string | undefined =>
    getBadge(moduleId, identity.kind) === "—" ? undefined : `/console/${MODULE_META[moduleId].path}`;

  const loading = loadingProjects || loadingUnits || loadingBookings || loadingLedger;
  const activePreset =
    DATE_PRESETS.find((p) => JSON.stringify(presetRange(p.value)) === JSON.stringify(filter.dateRange))
      ?.value ?? "all";

  return (
    <PageContainer>
      <PageHeader
        title="Management Dashboard"
        description="Reconciled portfolio view across projects, inventory, bookings, collections and refunds — figures aggregate live from the source registers."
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
            id: "period",
            label: "Period",
            value: activePreset,
            onChange: (value) => patchFilter({ dateRange: presetRange(value) }),
            options: [...DATE_PRESETS],
          },
        ]}
        onClearAll={() => patchFilter({ zone: undefined, projectId: undefined, dateRange: undefined })}
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Projects"
              value={zoneProjects.length}
              sublabel={`${kpis.publishedProjects} published`}
              icon={Building2}
              href={drill("03")}
            />
            <KpiCard
              label="Units available"
              value={kpis.available}
              sublabel={`of ${scoped.units.length} units in scope`}
              icon={Home}
              href={drill("04")}
            />
            <KpiCard
              label="Sales pipeline"
              value={kpis.pipeline}
              sublabel="Booked, payment in progress or allotted"
              icon={ClipboardList}
              href={drill("04")}
            />
            <KpiCard
              label="Registered & possessed"
              value={kpis.completed}
              sublabel="Lifecycle completed"
              icon={BadgeCheck}
              href={drill("09")}
            />
            <KpiCard
              label="Bookings in period"
              value={kpis.periodBookings}
              trend={kpis.bookingTrend}
              sublabel={activePreset === "all" ? "All time" : DATE_PRESETS.find((p) => p.value === activePreset)?.label}
              icon={ClipboardList}
              href={drill("07")}
            />
            <KpiCard
              label="Collections"
              value={formatRupeesCompact(kpis.collected)}
              sublabel="Paid against dues ledger"
              icon={IndianRupee}
              href={drill("08")}
            />
            <KpiCard
              label="Pending revenue"
              value={formatRupeesCompact(kpis.outstanding)}
              sublabel="Outstanding across all heads"
              icon={Hourglass}
              href={drill("08")}
            />
            <KpiCard
              label="Cancelled & refunded"
              value={kpis.cancelled}
              sublabel="Units released or refunded"
              icon={Ban}
              href={drill("10")}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Booking trend</CardTitle>
                <CardDescription>
                  {kpis.periodBookings} bookings per month in the selected scope, confirmed overlaid.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {bookingTrendSeries.length === 0 ? (
                  <EmptyState title="No bookings in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={TREND_CONFIG} className="h-64 w-full">
                    <LineChart data={bookingTrendSeries}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Line type="monotone" dataKey="total" stroke="var(--color-total)" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="confirmed" stroke="var(--color-confirmed)" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Inventory distribution by project</CardTitle>
                <CardDescription>
                  Unit lifecycle mix per project — drill into the Units register for the record-level view.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {distributionSeries.length === 0 ? (
                  <EmptyState title="No units in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={DISTRIBUTION_CONFIG} className="h-64 w-full">
                    <BarChart data={distributionSeries}>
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
                      <Bar dataKey="available" stackId="units" fill="var(--color-available)" />
                      <Bar dataKey="pipeline" stackId="units" fill="var(--color-pipeline)" />
                      <Bar dataKey="completed" stackId="units" fill="var(--color-completed)" />
                      <Bar dataKey="cancelled" stackId="units" fill="var(--color-cancelled)" radius={[4, 4, 0, 0]} />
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
