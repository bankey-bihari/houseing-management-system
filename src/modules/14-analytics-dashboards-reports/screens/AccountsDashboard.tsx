import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { format, parseISO, subDays } from "date-fns";
import { BadgeCheck, HandCoins, Hourglass, IndianRupee, ShieldOff, TriangleAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { getBadge, MODULE_META, type ModuleId } from "@/auth/permissions.config";
import type { PaymentDue, RefundCase } from "@/domain/types";
import { eligibleRefund, pendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar } from "@/shared/components/FilterBar";
import { KpiCard } from "@/shared/components/KpiCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/shared/components/ui/chart";
import { formatRupees, formatRupeesCompact } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { attemptsGateway, duesGateway, reconciliationGateway, type ReconciliationMatchStatus } from "@/modules/08-online-payment-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { refundCasesGateway } from "@/modules/10-cancellation-refund-auto-cancellation/mocks/gateway";
import { loadFilterContext, saveFilterContext, type DashboardFilter } from "./AnalyticsShell";

/**
 * F14-004 — Accounts Dashboard: payment/refund KPIs reconciled to Module 08
 * (dues/attempts/reconciliation) and Module 10 (refund cases). Every figure
 * is aggregated at render time from the same gateways the source registers
 * read (Business Rule: KPIs reconcile to source, never mutate).
 */

const PENDING_REFUND_STATUSES: RefundCase["status"][] = ["calculated", "processing", "on-hold"];
const EXCEPTION_STATUSES: ReconciliationMatchStatus[] = ["unmatched", "duplicate", "pending"];

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

const MATCH_STATUS_LABEL: Record<ReconciliationMatchStatus, string> = {
  matched: "Matched",
  unmatched: "Unmatched",
  duplicate: "Duplicate",
  pending: "Pending",
};

type BadgeVariant = "outline" | "approve" | "create" | "destructive" | "view";

const MATCH_STATUS_BADGE: Record<ReconciliationMatchStatus, BadgeVariant> = {
  matched: "create",
  unmatched: "destructive",
  duplicate: "approve",
  pending: "outline",
};

const REFUND_STATUS_LABEL: Record<RefundCase["status"], string> = {
  calculated: "Calculated",
  processing: "Processing",
  completed: "Completed",
  "on-hold": "On Hold",
  rejected: "Rejected",
};

const REFUND_STATUS_BADGE: Record<RefundCase["status"], BadgeVariant> = {
  calculated: "approve",
  processing: "approve",
  completed: "create",
  "on-hold": "outline",
  rejected: "destructive",
};

const COLLECTIONS_CONFIG = {
  collected: { label: "Collected", color: "var(--chart-1)" },
} satisfies ChartConfig;

const REVENUE_CONFIG = {
  amount: { label: "Collected", color: "var(--chart-2)" },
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

function inRange(isoDate: string | undefined, range: DashboardFilter["dateRange"]): boolean {
  if (!isoDate) return false;
  if (!range) return true;
  const day = isoDate.slice(0, 10);
  return day >= range.from && day <= range.to;
}

export function AccountsDashboard() {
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
  const { data: attempts, isLoading: loadingAttempts } = useQuery({
    queryKey: ["analytics", "attempts"],
    queryFn: () => attemptsGateway.list(),
  });
  const { data: reconciliation, isLoading: loadingReconciliation } = useQuery({
    queryKey: ["analytics", "reconciliation"],
    queryFn: () => reconciliationGateway.list(),
  });
  const { data: refundCases, isLoading: loadingRefunds } = useQuery({
    queryKey: ["analytics", "refundCases"],
    queryFn: () => refundCasesGateway.list(),
  });
  const { data: citizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: () => citizensGateway.list() });

  // Owner (Accounts Officer) + senior authority (Super Admin, Approver toggle) + Auditor read-only — docs/01 §5.
  const authorized =
    badge !== "—" &&
    (identity.kind === "accountsOfficer" ||
      identity.kind === "superAdmin" ||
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
    const unitById = new Map(scopedUnits.map((u) => [u.id, u]));
    const scopedBookings = (bookingRows ?? []).map((row) => row.booking).filter((b) => unitById.has(b.unitId));
    const bookingById = new Map(scopedBookings.map((b) => [b.id, b]));
    const scopedLedger = (ledger ?? []).filter((row) => unitById.has(row.booking.unitId));
    const scopedAttempts = (attempts ?? []).filter((row) => row.booking && unitById.has(row.booking.unitId));
    const scopedReconciliation = (reconciliation ?? []).filter(
      (row) => row.booking && unitById.has(row.booking.unitId),
    );
    const scopedRefundCases = (refundCases ?? []).filter((rc) => bookingById.has(rc.bookingId));
    return { unitById, bookingById, scopedLedger, scopedAttempts, scopedReconciliation, scopedRefundCases };
  }, [units, bookingRows, ledger, attempts, reconciliation, refundCases, projectScope]);

  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const refundAmount = (refundCase: RefundCase): number => {
    const booking = scoped.bookingById.get(refundCase.bookingId);
    const unit = booking ? scoped.unitById.get(booking.unitId) : undefined;
    return eligibleRefund(unit?.pricing.bookingAmount ?? 0, refundCase.eligiblePaidAmount, refundCase.deductionPercent, refundCase.approvedAdjustments);
  };

  const pendingRefunds = useMemo(
    () =>
      scoped.scopedRefundCases
        .filter((rc) => PENDING_REFUND_STATUSES.includes(rc.status))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [scoped.scopedRefundCases],
  );
  const completedRefunds = useMemo(
    () => scoped.scopedRefundCases.filter((rc) => rc.status === "completed"),
    [scoped.scopedRefundCases],
  );

  const exceptionRows = useMemo(
    () =>
      scoped.scopedReconciliation
        .filter((row) => EXCEPTION_STATUSES.includes(row.matchStatus))
        .sort((a, b) => b.attempt.initiatedAt.localeCompare(a.attempt.initiatedAt)),
    [scoped.scopedReconciliation],
  );

  const kpis = useMemo(() => {
    const collected = scoped.scopedLedger.reduce((sum, row) => sum + row.totalPaid, 0);
    const outstanding = scoped.scopedLedger.reduce((sum, row) => sum + row.totalOutstanding, 0);
    const periodAttempts = scoped.scopedAttempts.filter(
      (row) => row.attempt.status === "success" && inRange(row.attempt.settledAt, filter.dateRange),
    );
    const periodCollected = periodAttempts.reduce((sum, row) => sum + row.attempt.amount, 0);
    const pendingRefundAmount = pendingRefunds.reduce((sum, rc) => sum + refundAmount(rc), 0);
    const completedRefundAmount = completedRefunds.reduce((sum, rc) => sum + refundAmount(rc), 0);
    const exceptionAmount = exceptionRows.reduce((sum, row) => sum + row.attempt.amount, 0);
    return {
      collected,
      outstanding,
      periodCollected,
      pendingRefundAmount,
      completedRefundAmount,
      exceptionAmount,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, filter.dateRange, pendingRefunds, completedRefunds, exceptionRows]);

  const collectionsTrend = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const row of scoped.scopedAttempts) {
      if (row.attempt.status !== "success" || !row.attempt.settledAt) continue;
      if (!inRange(row.attempt.settledAt, filter.dateRange)) continue;
      const key = row.attempt.settledAt.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + row.attempt.amount);
    }
    return [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([month, collected]) => ({ month: format(parseISO(`${month}-01`), "MMM yy"), collected }));
  }, [scoped.scopedAttempts, filter.dateRange]);

  const revenueByHead = useMemo(() => {
    const byHead = new Map<PaymentDue["head"], number>();
    for (const row of scoped.scopedLedger) {
      for (const due of row.dues) {
        byHead.set(due.head, (byHead.get(due.head) ?? 0) + due.paidAmount);
      }
    }
    return (Object.keys(HEAD_LABEL) as PaymentDue["head"][])
      .map((head) => ({ head: HEAD_LABEL[head], amount: byHead.get(head) ?? 0 }))
      .filter((row) => row.amount > 0);
  }, [scoped.scopedLedger]);

  if (!authorized) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Accounts Dashboard is limited to Accounts Section"
          description="This view is owned by the Accounts Officer (Super Administrator and Approver/senior authority also have access; Auditor reads read-only). Open Analytics from the sidebar to land on your role's authorized view."
        />
      </PageContainer>
    );
  }

  const drill = (moduleId: ModuleId): string | undefined =>
    getBadge(moduleId, identity.kind) === "—" ? undefined : `/console/${MODULE_META[moduleId].path}`;

  const loading =
    loadingProjects || loadingUnits || loadingBookings || loadingLedger || loadingAttempts || loadingReconciliation || loadingRefunds;
  const activePreset =
    DATE_PRESETS.find((p) => JSON.stringify(presetRange(p.value)) === JSON.stringify(filter.dateRange))?.value ??
    "all";

  return (
    <PageContainer>
      <PageHeader
        title="Accounts Dashboard"
        description="Booking and balance collections, pending payments, refunds pending/completed, and payment exceptions — reconciled live from Module 08 and Module 10 registers."
      />

      <FilterBar
        filters={[
          {
            id: "zone",
            label: "Area / zone",
            value: filter.zone ?? "all",
            onChange: (value) => patchFilter({ zone: value === "all" ? undefined : value, projectId: undefined }),
            options: [{ value: "all", label: "All areas" }, ...zones.map((zone) => ({ value: zone, label: zone }))],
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <KpiCard
              label="Collections"
              value={formatRupeesCompact(kpis.collected)}
              sublabel="Total paid against dues ledger"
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
              label="Collections in period"
              value={formatRupeesCompact(kpis.periodCollected)}
              sublabel={activePreset === "all" ? "All time" : DATE_PRESETS.find((p) => p.value === activePreset)?.label}
              icon={IndianRupee}
            />
            <KpiCard
              label="Refunds pending"
              value={pendingRefunds.length}
              sublabel={formatRupeesCompact(kpis.pendingRefundAmount)}
              icon={HandCoins}
              href={drill("10")}
            />
            <KpiCard
              label="Refunds completed"
              value={completedRefunds.length}
              sublabel={formatRupeesCompact(kpis.completedRefundAmount)}
              icon={BadgeCheck}
              href={drill("10")}
            />
            <KpiCard
              label="Payment exceptions"
              value={exceptionRows.length}
              sublabel={formatRupeesCompact(kpis.exceptionAmount)}
              icon={TriangleAlert}
              href={drill("08") ? "/console/payments/reconciliation" : undefined}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Daily / monthly collections</CardTitle>
                <CardDescription>Settled payment amount by month, in the selected scope.</CardDescription>
              </CardHeader>
              <CardContent>
                {collectionsTrend.length === 0 ? (
                  <EmptyState title="No settled collections in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={COLLECTIONS_CONFIG} className="h-64 w-full">
                    <LineChart data={collectionsTrend}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        width={48}
                        tickFormatter={(v: number) => formatRupeesCompact(v)}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Line type="monotone" dataKey="collected" stroke="var(--color-collected)" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Revenue by payment head</CardTitle>
                <CardDescription>Collected amount split across booking, GST, registration, maintenance and other heads.</CardDescription>
              </CardHeader>
              <CardContent>
                {revenueByHead.length === 0 ? (
                  <EmptyState title="No collections in this scope" className="py-10" />
                ) : (
                  <ChartContainer config={REVENUE_CONFIG} className="h-64 w-full">
                    <BarChart data={revenueByHead}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="head"
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(name: string) => (name.length > 12 ? `${name.slice(0, 11)}…` : name)}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        width={48}
                        tickFormatter={(v: number) => formatRupeesCompact(v)}
                      />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="amount" fill="var(--color-amount)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Payment exceptions</CardTitle>
              <CardDescription>Unmatched, duplicate, and pending attempts awaiting Accounts disposition.</CardDescription>
            </CardHeader>
            <CardContent>
              {exceptionRows.length === 0 ? (
                <EmptyState title="No open exceptions" description="Every attempt in this scope reconciles cleanly." className="py-10" />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Booking</TableHead>
                        <TableHead>Payment Head</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Match Status</TableHead>
                        <TableHead>Disposition</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {exceptionRows.slice(0, 5).map((row) => (
                        <TableRow key={row.attempt.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {format(new Date(row.attempt.initiatedAt), "d MMM yyyy")}
                          </TableCell>
                          <TableCell className="font-medium">{row.booking?.id ?? "—"}</TableCell>
                          <TableCell>{row.due ? HEAD_LABEL[row.due.head] : "—"}</TableCell>
                          <TableCell className="font-tabular">{formatRupees(row.attempt.amount)}</TableCell>
                          <TableCell>
                            <Badge variant={MATCH_STATUS_BADGE[row.matchStatus]}>{MATCH_STATUS_LABEL[row.matchStatus]}</Badge>
                          </TableCell>
                          <TableCell>
                            {row.disposition ? (
                              <span className="text-muted-foreground">{row.disposition.status}</span>
                            ) : (
                              <Badge variant="destructive">Unresolved</Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {drill("08") ? (
                    <Link
                      to="/console/payments/reconciliation"
                      className="mt-3 inline-flex items-center text-sm font-medium text-primary hover:underline"
                    >
                      View all {exceptionRows.length} exceptions in Reconciliation register
                    </Link>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Refunds pending</CardTitle>
              <CardDescription>Approved cancellations awaiting refund calculation or processing.</CardDescription>
            </CardHeader>
            <CardContent>
              {pendingRefunds.length === 0 ? (
                <EmptyState title="Nothing pending" description="No refund case is currently awaiting action." className="py-10" />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Refund Ref</TableHead>
                        <TableHead>Citizen</TableHead>
                        <TableHead>Property</TableHead>
                        <TableHead>Eligible Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Ageing (days)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingRefunds.slice(0, 5).map((rc) => {
                        const booking = scoped.bookingById.get(rc.bookingId);
                        const unit = booking ? scoped.unitById.get(booking.unitId) : undefined;
                        const citizen = booking ? citizenById.get(booking.citizenId) : undefined;
                        return (
                          <TableRow key={rc.id}>
                            <TableCell className="font-medium">
                              {drill("10") ? (
                                <Link to={`/console/cancellations/refunds/${rc.id}`} className="hover:underline">
                                  {rc.id}
                                </Link>
                              ) : (
                                rc.id
                              )}
                            </TableCell>
                            <TableCell>{citizen?.name ?? "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{unit?.unitNo ?? rc.bookingId}</TableCell>
                            <TableCell className="font-tabular">{formatRupees(refundAmount(rc))}</TableCell>
                            <TableCell>
                              <Badge variant={REFUND_STATUS_BADGE[rc.status]}>{REFUND_STATUS_LABEL[rc.status]}</Badge>
                            </TableCell>
                            <TableCell className="font-tabular">{pendingAgeDays(rc.updatedAt)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  {drill("10") ? (
                    <Link
                      to="/console/cancellations/refunds"
                      className="mt-3 inline-flex items-center text-sm font-medium text-primary hover:underline"
                    >
                      View all {pendingRefunds.length} pending refunds in Refund Worklist
                    </Link>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  );
}

