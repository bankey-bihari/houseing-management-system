import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { Download, HandCoins, IndianRupee, ShieldOff, TriangleAlert } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import type { PaymentDue, RefundCase } from "@/domain/types";
import { daysUntilDue, eligibleRefund, outstandingBalance, pendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { KpiCard } from "@/shared/components/KpiCard";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { formatRupees, formatRupeesCompact } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { duesGateway } from "@/modules/08-online-payment-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { cancellationsGateway, refundCasesGateway } from "@/modules/10-cancellation-refund-auto-cancellation/mocks/gateway";

/**
 * F14-007 — Financial, Refund & Cancellation Reports. Read-only report pack
 * over Module 08 dues and Module 10 cancellation/refund registers; every
 * total is computed at render time from the same source records the owning
 * modules expose (Business Rule: "no general-ledger replacement").
 */

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

const DUE_STATUS_LABEL: Record<PaymentDue["status"], string> = {
  pending: "Pending",
  partial: "Partial",
  settled: "Settled",
};

type BadgeVariant = "outline" | "approve" | "create" | "destructive" | "view";

const DUE_STATUS_BADGE: Record<PaymentDue["status"], BadgeVariant> = {
  pending: "destructive",
  partial: "approve",
  settled: "create",
};

const CANCELLATION_STATUS_LABEL: Record<string, string> = {
  submitted: "Submitted",
  "under-review": "Under Review",
  "under-approval": "Under Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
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

const AGE_BUCKETS = [
  { value: "all", label: "All ages" },
  { value: "0-30", label: "0–30 days" },
  { value: "31-60", label: "31–60 days" },
  { value: "61-90", label: "61–90 days" },
  { value: "90+", label: "90+ days" },
] as const;

const DATE_PRESETS = [
  { value: "all", label: "All time" },
  { value: "90d", label: "Last 90 days" },
  { value: "180d", label: "Last 180 days" },
] as const;

function presetRange(preset: string): { from: string; to: string } | undefined {
  const days = preset === "90d" ? 90 : preset === "180d" ? 180 : undefined;
  if (!days) return undefined;
  const to = new Date();
  return { from: format(subDays(to, days), "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") };
}

function inRange(isoDate: string | undefined, range: { from: string; to: string } | undefined): boolean {
  if (!isoDate) return false;
  if (!range) return true;
  const day = isoDate.slice(0, 10);
  return day >= range.from && day <= range.to;
}

function ageBucket(overdueDays: number): (typeof AGE_BUCKETS)[number]["value"] {
  if (overdueDays <= 0) return "all";
  if (overdueDays <= 30) return "0-30";
  if (overdueDays <= 60) return "31-60";
  if (overdueDays <= 90) return "61-90";
  return "90+";
}

function toCsvValue(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = rows.map((row) => row.map(toCsvValue).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface StoredFilter {
  zone?: string;
  projectId?: string;
  dateRange?: { from: string; to: string };
}

const STORAGE_KEY = "f14-007-financial-report-filter";

function loadFilter(): StoredFilter {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredFilter) : {};
  } catch {
    return {};
  }
}

function saveFilter(filter: StoredFilter) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(filter));
}

export function FinancialReports() {
  const { identity } = useIdentity();
  const badge = usePermission("14");

  const [filter, setFilter] = useState<StoredFilter>(() => loadFilter());
  const [headFilter, setHeadFilter] = useState("all");
  const [dueStatusFilter, setDueStatusFilter] = useState("all");
  const [ageFilter, setAgeFilter] = useState("all");
  const [cancellationStatusFilter, setCancellationStatusFilter] = useState("all");
  const [refundStatusFilter, setRefundStatusFilter] = useState("all");

  useEffect(() => setFilter(loadFilter()), [identity]);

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
  const { data: citizens, isLoading: loadingCitizens } = useQuery({
    queryKey: ["analytics", "citizens"],
    queryFn: () => citizensGateway.list(),
  });
  const { data: cancellations, isLoading: loadingCancellations } = useQuery({
    queryKey: ["analytics", "cancellations"],
    queryFn: () => cancellationsGateway.list(),
  });
  const { data: refundCases, isLoading: loadingRefunds } = useQuery({
    queryKey: ["analytics", "refundCases"],
    queryFn: () => refundCasesGateway.list(),
  });

  // Owner (Accounts Officer) + senior authority (Super Admin, Approver) + Auditor read-only — spec Actors/Security.
  const authorized =
    badge !== "—" &&
    (identity.kind === "accountsOfficer" ||
      identity.kind === "superAdmin" ||
      identity.kind === "auditor" ||
      (identity.approverFor?.length ?? 0) > 0);

  const patchFilter = (patch: Partial<StoredFilter>) => {
    const next = { ...filter, ...patch };
    setFilter(next);
    saveFilter(next);
  };

  const zones = useMemo(() => [...new Set((projects ?? []).map((p) => p.location.zone))].sort(), [projects]);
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
    const scopedLedger = (ledger ?? []).filter((row) => bookingById.has(row.booking.id));
    return { unitById, bookingById, scopedLedger };
  }, [units, bookingRows, ledger, projectScope]);

  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);

  const loading =
    loadingProjects ||
    loadingUnits ||
    loadingBookings ||
    loadingLedger ||
    loadingCitizens ||
    loadingCancellations ||
    loadingRefunds;

  // ---- Tab 1: Revenue & Collection ----------------------------------
  const dueRows = useMemo(() => {
    const rows: Array<{ due: PaymentDue; bookingId: string; unitNo: string; projectName: string; citizenName: string }> = [];
    for (const ledgerRow of scoped.scopedLedger) {
      const unit = scoped.unitById.get(ledgerRow.booking.unitId);
      const project = unit ? projectById.get(unit.projectId) : undefined;
      const citizen = citizenById.get(ledgerRow.booking.citizenId);
      for (const due of ledgerRow.dues) {
        rows.push({
          due,
          bookingId: ledgerRow.booking.id,
          unitNo: unit?.unitNo ?? "—",
          projectName: project?.name ?? "—",
          citizenName: citizen?.name ?? "—",
        });
      }
    }
    return rows;
  }, [scoped, projectById, citizenById]);

  const revenueRows = useMemo(
    () =>
      dueRows
        .filter((row) => inRange(row.due.dueDate, filter.dateRange))
        .filter((row) => headFilter === "all" || row.due.head === headFilter)
        .filter((row) => dueStatusFilter === "all" || row.due.status === dueStatusFilter)
        .sort((a, b) => b.due.dueDate.localeCompare(a.due.dueDate)),
    [dueRows, filter.dateRange, headFilter, dueStatusFilter],
  );

  const revenueTotals = useMemo(
    () =>
      revenueRows.reduce(
        (acc, row) => ({
          payable: acc.payable + row.due.totalPayable,
          paid: acc.paid + row.due.paidAmount,
          outstanding: acc.outstanding + outstandingBalance(row.due),
        }),
        { payable: 0, paid: 0, outstanding: 0 },
      ),
    [revenueRows],
  );

  function exportRevenue() {
    const header = ["Booking", "Project", "Unit", "Applicant", "Payment Head", "Due Date", "Payable", "Paid", "Outstanding", "Status"];
    const csvRows = revenueRows.map((row) => [
      row.bookingId,
      row.projectName,
      row.unitNo,
      row.citizenName,
      HEAD_LABEL[row.due.head],
      format(new Date(row.due.dueDate), "d MMM yyyy"),
      String(row.due.totalPayable),
      String(row.due.paidAmount),
      String(outstandingBalance(row.due)),
      DUE_STATUS_LABEL[row.due.status],
    ]);
    downloadCsv(`revenue-collection-report-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...csvRows]);
  }

  // ---- Tab 2: Outstanding Analysis -----------------------------------
  const outstandingRows = useMemo(
    () =>
      dueRows
        .filter((row) => outstandingBalance(row.due) > 0)
        .filter((row) => headFilter === "all" || row.due.head === headFilter)
        .map((row) => ({ ...row, overdueDays: Math.max(0, -daysUntilDue(row.due.dueDate)) }))
        .filter((row) => ageFilter === "all" || ageBucket(row.overdueDays) === ageFilter)
        .sort((a, b) => b.overdueDays - a.overdueDays),
    [dueRows, headFilter, ageFilter],
  );

  const outstandingTotal = useMemo(
    () => outstandingRows.reduce((sum, row) => sum + outstandingBalance(row.due), 0),
    [outstandingRows],
  );

  function exportOutstanding() {
    const header = ["Booking", "Project", "Unit", "Applicant", "Payment Head", "Due Date", "Outstanding", "Days Overdue", "Status"];
    const csvRows = outstandingRows.map((row) => [
      row.bookingId,
      row.projectName,
      row.unitNo,
      row.citizenName,
      HEAD_LABEL[row.due.head],
      format(new Date(row.due.dueDate), "d MMM yyyy"),
      String(outstandingBalance(row.due)),
      String(row.overdueDays),
      DUE_STATUS_LABEL[row.due.status],
    ]);
    downloadCsv(`outstanding-analysis-report-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...csvRows]);
  }

  // ---- Tab 3: Refund / Cancellation Register --------------------------
  const registerRows = useMemo(() => {
    const refundByCancellationId = new Map((refundCases ?? []).map((rc) => [rc.cancellationId, rc]));
    return (cancellations ?? [])
      .filter((c) => scoped.bookingById.has(c.bookingId))
      .map((cancellation) => {
        const booking = scoped.bookingById.get(cancellation.bookingId);
        const unit = booking ? scoped.unitById.get(booking.unitId) : undefined;
        const project = unit ? projectById.get(unit.projectId) : undefined;
        const citizen = citizenById.get(cancellation.citizenId);
        const refundCase = refundByCancellationId.get(cancellation.id);
        const refundAmount = refundCase
          ? eligibleRefund(
              unit?.pricing.bookingAmount ?? 0,
              refundCase.eligiblePaidAmount,
              refundCase.deductionPercent,
              refundCase.approvedAdjustments,
            )
          : 0;
        return { cancellation, refundCase, unit, projectName: project?.name ?? "—", citizenName: citizen?.name ?? "—", refundAmount };
      })
      .filter((row) => inRange(row.cancellation.createdAt, filter.dateRange))
      .filter((row) => cancellationStatusFilter === "all" || row.cancellation.status === cancellationStatusFilter)
      .filter((row) => {
        if (refundStatusFilter === "all") return true;
        if (refundStatusFilter === "none") return !row.refundCase;
        return row.refundCase?.status === refundStatusFilter;
      })
      .sort((a, b) => b.cancellation.updatedAt.localeCompare(a.cancellation.updatedAt));
  }, [cancellations, refundCases, scoped, projectById, citizenById, filter.dateRange, cancellationStatusFilter, refundStatusFilter]);

  const registerTotals = useMemo(
    () => ({
      refundedAmount: registerRows
        .filter((row) => row.refundCase?.status === "completed")
        .reduce((sum, row) => sum + row.refundAmount, 0),
      pendingCount: registerRows.filter((row) => row.refundCase && !["completed", "rejected"].includes(row.refundCase.status)).length,
    }),
    [registerRows],
  );

  function exportRegister() {
    const header = ["Cancellation Ref", "Booking", "Project", "Unit", "Applicant", "Requested Date", "Cancellation Status", "Refund Status", "Refund Amount", "Ageing (days)"];
    const csvRows = registerRows.map((row) => [
      row.cancellation.id,
      row.cancellation.bookingId,
      row.projectName,
      row.unit?.unitNo ?? "—",
      row.citizenName,
      format(new Date(row.cancellation.createdAt), "d MMM yyyy"),
      CANCELLATION_STATUS_LABEL[row.cancellation.status] ?? row.cancellation.status,
      row.refundCase ? REFUND_STATUS_LABEL[row.refundCase.status] : "Not raised",
      String(row.refundAmount),
      String(pendingAgeDays(row.refundCase?.updatedAt ?? row.cancellation.updatedAt)),
    ]);
    downloadCsv(`refund-cancellation-register-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...csvRows]);
  }

  if (!authorized) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Financial Reports is limited to Accounts Section"
          description="This report pack is owned by the Accounts Officer (Super Administrator and Approver/senior authority also have access; Auditor reads read-only). Open Analytics from the sidebar to land on your role's authorized view."
        />
      </PageContainer>
    );
  }

  const activePreset =
    DATE_PRESETS.find((p) => JSON.stringify(presetRange(p.value)) === JSON.stringify(filter.dateRange))?.value ?? "all";

  const scopeFilters: FilterDef[] = [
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
      options: [{ value: "all", label: "All projects" }, ...zoneProjects.map((p) => ({ value: p.id, label: p.name }))],
    },
    {
      id: "period",
      label: "Period",
      value: activePreset,
      onChange: (value) => patchFilter({ dateRange: presetRange(value) }),
      options: [...DATE_PRESETS],
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Financial, Refund & Cancellation Reports"
        description="Revenue/collection, outstanding analysis, and refund/cancellation registers — reconciled live from Module 08 and Module 10 source records."
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <Tabs defaultValue="revenue" className="gap-4">
          <TabsList>
            <TabsTrigger value="revenue">Revenue & Collection</TabsTrigger>
            <TabsTrigger value="outstanding">Outstanding Analysis</TabsTrigger>
            <TabsTrigger value="register">Refund & Cancellation Register</TabsTrigger>
          </TabsList>

          <TabsContent value="revenue" className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <KpiCard label="Total payable" value={formatRupeesCompact(revenueTotals.payable)} icon={IndianRupee} />
              <KpiCard label="Total collected" value={formatRupeesCompact(revenueTotals.paid)} icon={IndianRupee} />
              <KpiCard label="Total outstanding" value={formatRupeesCompact(revenueTotals.outstanding)} icon={TriangleAlert} />
            </div>

            <FilterBar
              filters={[
                ...scopeFilters,
                {
                  id: "head",
                  label: "Payment Head",
                  value: headFilter,
                  onChange: setHeadFilter,
                  options: [{ value: "all", label: "All heads" }, ...Object.entries(HEAD_LABEL).map(([value, label]) => ({ value, label }))],
                },
                {
                  id: "status",
                  label: "Status",
                  value: dueStatusFilter,
                  onChange: setDueStatusFilter,
                  options: [{ value: "all", label: "All statuses" }, ...Object.entries(DUE_STATUS_LABEL).map(([value, label]) => ({ value, label }))],
                },
              ]}
              onClearAll={() => {
                patchFilter({ zone: undefined, projectId: undefined, dateRange: undefined });
                setHeadFilter("all");
                setDueStatusFilter("all");
              }}
            />

            <div className="flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={exportRevenue} disabled={revenueRows.length === 0}>
                <Download className="size-4" /> Export CSV
              </Button>
            </div>

            {revenueRows.length === 0 ? (
              <EmptyState title="No dues in this scope" description="Adjust the filters to widen the report scope." className="py-10" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Project / Unit</TableHead>
                    <TableHead>Applicant</TableHead>
                    <TableHead>Payment Head</TableHead>
                    <TableHead>Payable</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Outstanding</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revenueRows.map((row) => (
                    <TableRow key={row.due.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {format(new Date(row.due.dueDate), "d MMM yyyy")}
                      </TableCell>
                      <TableCell className="font-medium">
                        {row.projectName} / {row.unitNo}
                      </TableCell>
                      <TableCell>{row.citizenName}</TableCell>
                      <TableCell>{HEAD_LABEL[row.due.head]}</TableCell>
                      <TableCell className="font-tabular">{formatRupees(row.due.totalPayable)}</TableCell>
                      <TableCell className="font-tabular">{formatRupees(row.due.paidAmount)}</TableCell>
                      <TableCell className="font-tabular">{formatRupees(outstandingBalance(row.due))}</TableCell>
                      <TableCell>
                        <Badge variant={DUE_STATUS_BADGE[row.due.status]}>{DUE_STATUS_LABEL[row.due.status]}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4}>Totals ({revenueRows.length} rows)</TableCell>
                    <TableCell className="font-tabular">{formatRupees(revenueTotals.payable)}</TableCell>
                    <TableCell className="font-tabular">{formatRupees(revenueTotals.paid)}</TableCell>
                    <TableCell className="font-tabular">{formatRupees(revenueTotals.outstanding)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="outstanding" className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <KpiCard label="Outstanding balance" value={formatRupeesCompact(outstandingTotal)} icon={TriangleAlert} />
              <KpiCard label="Dues outstanding" value={outstandingRows.length} icon={HandCoins} />
            </div>

            <FilterBar
              filters={[
                ...scopeFilters.filter((f) => f.id !== "period"),
                {
                  id: "head",
                  label: "Payment Head",
                  value: headFilter,
                  onChange: setHeadFilter,
                  options: [{ value: "all", label: "All heads" }, ...Object.entries(HEAD_LABEL).map(([value, label]) => ({ value, label }))],
                },
                {
                  id: "age",
                  label: "Ageing",
                  value: ageFilter,
                  onChange: setAgeFilter,
                  options: [...AGE_BUCKETS],
                },
              ]}
              onClearAll={() => {
                patchFilter({ zone: undefined, projectId: undefined });
                setHeadFilter("all");
                setAgeFilter("all");
              }}
            />

            <div className="flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={exportOutstanding} disabled={outstandingRows.length === 0}>
                <Download className="size-4" /> Export CSV
              </Button>
            </div>

            {outstandingRows.length === 0 ? (
              <EmptyState title="Nothing outstanding" description="No dues carry an outstanding balance in this scope." className="py-10" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Project / Unit</TableHead>
                    <TableHead>Applicant</TableHead>
                    <TableHead>Payment Head</TableHead>
                    <TableHead>Outstanding</TableHead>
                    <TableHead>Days Overdue</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outstandingRows.map((row) => (
                    <TableRow key={row.due.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {format(new Date(row.due.dueDate), "d MMM yyyy")}
                      </TableCell>
                      <TableCell className="font-medium">
                        {row.projectName} / {row.unitNo}
                      </TableCell>
                      <TableCell>{row.citizenName}</TableCell>
                      <TableCell>{HEAD_LABEL[row.due.head]}</TableCell>
                      <TableCell className="font-tabular">{formatRupees(outstandingBalance(row.due))}</TableCell>
                      <TableCell className="font-tabular">{row.overdueDays}</TableCell>
                      <TableCell>
                        <Badge variant={DUE_STATUS_BADGE[row.due.status]}>{DUE_STATUS_LABEL[row.due.status]}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={4}>Totals ({outstandingRows.length} rows)</TableCell>
                    <TableCell className="font-tabular">{formatRupees(outstandingTotal)}</TableCell>
                    <TableCell colSpan={2} />
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="register" className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <KpiCard label="Refunded (completed)" value={formatRupeesCompact(registerTotals.refundedAmount)} icon={IndianRupee} />
              <KpiCard label="Refunds pending" value={registerTotals.pendingCount} icon={HandCoins} />
            </div>

            <FilterBar
              filters={[
                ...scopeFilters,
                {
                  id: "cancellationStatus",
                  label: "Cancellation Status",
                  value: cancellationStatusFilter,
                  onChange: setCancellationStatusFilter,
                  options: [{ value: "all", label: "All statuses" }, ...Object.entries(CANCELLATION_STATUS_LABEL).map(([value, label]) => ({ value, label }))],
                },
                {
                  id: "refundStatus",
                  label: "Refund Status",
                  value: refundStatusFilter,
                  onChange: setRefundStatusFilter,
                  options: [
                    { value: "all", label: "All refund statuses" },
                    { value: "none", label: "Not raised" },
                    ...Object.entries(REFUND_STATUS_LABEL).map(([value, label]) => ({ value, label })),
                  ],
                },
              ]}
              onClearAll={() => {
                patchFilter({ zone: undefined, projectId: undefined, dateRange: undefined });
                setCancellationStatusFilter("all");
                setRefundStatusFilter("all");
              }}
            />

            <div className="flex justify-end">
              <Button type="button" variant="outline" size="sm" onClick={exportRegister} disabled={registerRows.length === 0}>
                <Download className="size-4" /> Export CSV
              </Button>
            </div>

            {registerRows.length === 0 ? (
              <EmptyState title="No cancellations in this scope" description="Adjust the filters to widen the report scope." className="py-10" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cancellation Ref</TableHead>
                    <TableHead>Project / Unit</TableHead>
                    <TableHead>Applicant</TableHead>
                    <TableHead>Requested</TableHead>
                    <TableHead>Cancellation Status</TableHead>
                    <TableHead>Refund Status</TableHead>
                    <TableHead>Refund Amount</TableHead>
                    <TableHead>Ageing (days)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registerRows.map((row) => (
                    <TableRow key={row.cancellation.id}>
                      <TableCell className="font-medium">{row.cancellation.id}</TableCell>
                      <TableCell>
                        {row.projectName} / {row.unit?.unitNo ?? "—"}
                      </TableCell>
                      <TableCell>{row.citizenName}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {format(new Date(row.cancellation.createdAt), "d MMM yyyy")}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{CANCELLATION_STATUS_LABEL[row.cancellation.status] ?? row.cancellation.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {row.refundCase ? (
                          <Badge variant={REFUND_STATUS_BADGE[row.refundCase.status]}>{REFUND_STATUS_LABEL[row.refundCase.status]}</Badge>
                        ) : (
                          <span className="text-muted-foreground">Not raised</span>
                        )}
                      </TableCell>
                      <TableCell className="font-tabular">{row.refundCase ? formatRupees(row.refundAmount) : "—"}</TableCell>
                      <TableCell className="font-tabular">
                        {pendingAgeDays(row.refundCase?.updatedAt ?? row.cancellation.updatedAt)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={6}>Totals ({registerRows.length} rows)</TableCell>
                    <TableCell className="font-tabular">{formatRupees(registerTotals.refundedAmount)}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </TabsContent>
        </Tabs>
      )}
    </PageContainer>
  );
}
