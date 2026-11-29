import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import {
  ArrowUpDown,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  Home,
  IndianRupee,
  KeyRound,
  PackageCheck,
  ShieldAlert,
  ShieldOff,
} from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import type { IdentityKind } from "@/auth/permissions.config";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet";
import { formatRupees, formatRupeesCompact } from "@/shared/lib/format";
import { registrationAgeingDays, possessionAgeingDays } from "@/domain/calculations";
import type { AccessAuditEvent, Application, Booking, Project, Unit, UnitStatus } from "@/domain/types";

import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { duesGateway, type BookingDuesLedger } from "@/modules/08-online-payment-management/mocks/gateway";
import {
  possessionGateway,
  registrationGateway,
  type PossessionWorklistRow,
  type RegistrationWorklistRow,
} from "@/modules/09-allotment-sale-deed-registration-possession/mocks/gateway";
import { accessAuditGateway, personsGateway, postsGateway, rolesGateway } from "@/modules/01-user-role-management/mocks/gateway";

/**
 * F14-006 — Standard Operational Reports: packaged, filterable read-only
 * registers over Modules 03/04/06/07/08/09/01 (roles-in-module.md), each
 * scoped to the viewer's own process per the matrix — Auditor and Super
 * Admin see every packaged report, the three register-scoped officer posts
 * see only their own (component-map.md `OperationalReportList`).
 */

type BadgeVariant = "outline" | "approve" | "create" | "destructive" | "view";
type SortDir = "asc" | "desc";

const APPLICATION_STATUS_LABEL: Record<Application["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "verification-pending": "Verification Pending",
  "clarification-requested": "Clarification Requested",
  recommended: "Recommended",
  approved: "Approved",
  rejected: "Rejected",
};

const APPLICATION_STATUS_BADGE: Record<Application["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "verification-pending": "approve",
  "clarification-requested": "approve",
  recommended: "approve",
  approved: "create",
  rejected: "destructive",
};

const BOOKING_STATUS_LABEL: Record<Booking["status"], string> = {
  "pending-payment": "Payment Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

const BOOKING_STATUS_BADGE: Record<Booking["status"], BadgeVariant> = {
  "pending-payment": "approve",
  confirmed: "create",
  cancelled: "destructive",
};

const PROJECT_STATUS_BADGE: Record<Project["status"], BadgeVariant> = {
  draft: "outline",
  "pending-approval": "approve",
  approved: "view",
  published: "create",
  archived: "outline",
};

const UNIT_STATUS_BADGE: Record<UnitStatus, BadgeVariant> = {
  draft: "outline",
  available: "create",
  booked: "approve",
  "payment-in-progress": "approve",
  allotted: "approve",
  registered: "view",
  possessed: "view",
  cancelled: "destructive",
  refunded: "destructive",
};

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return format(parseISO(iso), "dd MMM yyyy");
}

function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  return format(parseISO(iso), "dd MMM yyyy, HH:mm");
}

/** Security §F14-006: protected sensitive fields — show only the last 4 characters. */
function maskId(value?: string): string {
  if (!value) return "—";
  return value.length <= 4 ? value : `••••${value.slice(-4)}`;
}

function compareValues(a: string | number, b: string | number, dir: SortDir): number {
  const mul = dir === "asc" ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return (a - b) * mul;
  return String(a).localeCompare(String(b)) * mul;
}

function toggleSort<K extends string>(state: { key: K; dir: SortDir }, key: K): { key: K; dir: SortDir } {
  if (state.key !== key) return { key, dir: "asc" };
  return { key, dir: state.dir === "asc" ? "desc" : "asc" };
}

function SortableHead<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string;
  sortKey: K;
  sort: { key: K; dir: SortDir };
  onSort: (key: K) => void;
  className?: string;
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 font-medium hover:text-foreground"
      >
        {label}
        {active ? (
          sort.dir === "asc" ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />
        ) : (
          <ArrowUpDown className="size-3.5 text-muted-foreground/40" />
        )}
      </button>
    </TableHead>
  );
}

/** Totals strip — F14-006 Calculations: "totals and counts from source registers only". */
function ReportTotals({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-border bg-muted/30 px-4 py-3">
          <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{item.label}</div>
          <div className="text-lg font-semibold tabular-nums">{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function DetailSheet({
  open,
  onOpenChange,
  title,
  description,
  fields,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  fields: { label: string; value: ReactNode }[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <div className="flex flex-col gap-3 px-4 pb-4">
          {fields.map((f, i) => (
            <div key={i} className="flex flex-col gap-0.5 border-b border-border/60 pb-2 last:border-0">
              <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{f.label}</span>
              <span className="text-sm break-words">{f.value}</span>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ---- Report registry ------------------------------------------------------

type ReportId =
  | "projects"
  | "units"
  | "bookings"
  | "applications"
  | "dues"
  | "registration-pendency"
  | "possession-pendency"
  | "audit-log";

interface ReportMeta {
  id: ReportId;
  label: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
}

const REPORTS: ReportMeta[] = [
  {
    id: "projects",
    label: "Project Register",
    description: "Every housing project, its zone/city, unit count, and approval/publish status.",
    icon: Building2,
  },
  {
    id: "units",
    label: "Inventory / Unit Status Register",
    description: "Every unit across all projects with its lifecycle status and pricing.",
    icon: Home,
  },
  {
    id: "bookings",
    label: "Booking Register",
    description: "Every first-come booking with its unit, applicant, and settlement status.",
    icon: ClipboardList,
  },
  {
    id: "applications",
    label: "Citizen Application Register",
    description: "Every submitted application and its verification/approval status.",
    icon: FileText,
  },
  {
    id: "dues",
    label: "Payment & Dues Register",
    description: "Every booking's dues ledger — payable, paid, and outstanding by head.",
    icon: IndianRupee,
  },
  {
    id: "registration-pendency",
    label: "Registration Pendency Register",
    description: "Bookings with an approved sale deed still awaiting offline registration.",
    icon: KeyRound,
  },
  {
    id: "possession-pendency",
    label: "Possession Pendency Register",
    description: "Bookings with completed registration still awaiting possession handover.",
    icon: PackageCheck,
  },
  {
    id: "audit-log",
    label: "Administrative Activity & Audit Log",
    description: "Read-only login, logout, and privileged-access history across the system.",
    icon: ShieldAlert,
  },
];

/** Who may open each packaged report — roles-in-module.md: officers see only their own process register, Auditor and Super Admin see every report. */
const REPORT_ACCESS: Record<ReportId, IdentityKind[]> = {
  projects: ["housingEstateOfficer", "auditor", "superAdmin"],
  units: ["housingEstateOfficer", "auditor", "superAdmin"],
  bookings: ["housingEstateOfficer", "auditor", "superAdmin"],
  applications: ["housingEstateOfficer", "auditor", "superAdmin"],
  dues: ["housingEstateOfficer", "auditor", "superAdmin"],
  "registration-pendency": ["registrationOfficer", "auditor", "superAdmin"],
  "possession-pendency": ["possessionOfficer", "auditor", "superAdmin"],
  "audit-log": ["auditor", "superAdmin"],
};

function reportsFor(identity: IdentityKind): ReportMeta[] {
  return REPORTS.filter((r) => REPORT_ACCESS[r.id].includes(identity));
}

// ---- Panels ---------------------------------------------------------------

function ProjectsPanel() {
  const { data: projects, isLoading } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<{ key: "name" | "units" | "status" | "completion"; dir: SortDir }>({
    key: "name",
    dir: "asc",
  });
  const [selected, setSelected] = useState<Project>();

  const zones = useMemo(() => [...new Set((projects ?? []).map((p) => p.location.zone))].sort(), [projects]);
  const statuses = useMemo(() => [...new Set((projects ?? []).map((p) => p.status))].sort(), [projects]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (projects ?? [])
      .filter((p) => zone === "all" || p.location.zone === zone)
      .filter((p) => status === "all" || p.status === status)
      .filter((p) => !query || [p.name, p.type, p.location.city].join(" ").toLowerCase().includes(query))
      .sort((a, b) => {
        const av = sort.key === "units" ? a.unitCounts.total : sort.key === "status" ? a.status : sort.key === "completion" ? (a.completionDate ?? "") : a.name;
        const bv = sort.key === "units" ? b.unitCounts.total : sort.key === "status" ? b.status : sort.key === "completion" ? (b.completionDate ?? "") : b.name;
        return compareValues(av, bv, sort.dir);
      });
  }, [projects, zone, status, search, sort]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      units: rows.reduce((sum, p) => sum + p.unitCounts.total, 0),
      published: rows.filter((p) => p.status === "published").length,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "zone",
      label: "Zone",
      value: zone,
      onChange: setZone,
      options: [{ value: "all", label: "All zones" }, ...zones.map((z) => ({ value: z, label: z }))],
    },
    {
      id: "status",
      label: "Status",
      value: status,
      onChange: setStatus,
      options: [{ value: "all", label: "All statuses" }, ...statuses.map((s) => ({ value: s, label: s }))],
    },
  ];

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by project name, type, or city" aria-label="Search projects" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setZone("all"); setStatus("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Projects", value: totals.count },
          { label: "Total units", value: totals.units },
          { label: "Published", value: totals.published },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={Building2} title="No projects match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead label="Project" sortKey="name" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <TableHead>Zone / City</TableHead>
              <TableHead>Type</TableHead>
              <SortableHead label="Units" sortKey="units" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Completion" sortKey="completion" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id} className="cursor-pointer" onClick={() => setSelected(p)}>
                <TableCell className="font-medium">{p.name}</TableCell>
                <TableCell className="text-muted-foreground">{p.location.zone} · {p.location.city}</TableCell>
                <TableCell>{p.type}</TableCell>
                <TableCell className="tabular-nums">{p.unitCounts.total}</TableCell>
                <TableCell><Badge variant={PROJECT_STATUS_BADGE[p.status]}>{p.status}</Badge></TableCell>
                <TableCell className="text-muted-foreground">{formatDate(p.completionDate)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected?.name ?? ""}
        description={selected ? `${selected.type} · ${selected.location.zone}, ${selected.location.city}` : undefined}
        fields={
          selected
            ? [
                { label: "Status", value: <Badge variant={PROJECT_STATUS_BADGE[selected.status]}>{selected.status}</Badge> },
                { label: "Phase", value: selected.location.phase ?? "—" },
                { label: "Layout", value: selected.layout ?? "—" },
                { label: "Total units", value: selected.unitCounts.total },
                { label: "Amenities", value: selected.amenities.join(", ") || "—" },
                {
                  label: "Booking window",
                  value: selected.bookingWindow
                    ? `${formatDate(selected.bookingWindow.opensAt)} – ${formatDate(selected.bookingWindow.closesAt)}`
                    : "—",
                },
                { label: "Completion date", value: formatDate(selected.completionDate) },
                { label: "Documents on file", value: selected.documents.length },
              ]
            : []
        }
      />
    </div>
  );
}

function UnitsPanel() {
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<{ key: "unitNo" | "area" | "status" | "price"; dir: SortDir }>({ key: "unitNo", dir: "asc" });
  const [selected, setSelected] = useState<Unit>();

  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (units ?? [])
      .filter((u) => projectId === "all" || u.projectId === projectId)
      .filter((u) => status === "all" || u.status === status)
      .filter((u) => !query || [u.unitNo, u.propertyType, u.tower].filter(Boolean).join(" ").toLowerCase().includes(query))
      .sort((a, b) => {
        const av = sort.key === "area" ? a.areas.carpet : sort.key === "status" ? a.status : sort.key === "price" ? a.pricing.basePrice : a.unitNo;
        const bv = sort.key === "area" ? b.areas.carpet : sort.key === "status" ? b.status : sort.key === "price" ? b.pricing.basePrice : b.unitNo;
        return compareValues(av, bv, sort.dir);
      });
  }, [units, projectId, status, search, sort]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      available: rows.filter((u) => u.status === "available").length,
      pipeline: rows.filter((u) => ["booked", "payment-in-progress", "allotted"].includes(u.status)).length,
      completed: rows.filter((u) => ["registered", "possessed"].includes(u.status)).length,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "project",
      label: "Project",
      value: projectId,
      onChange: setProjectId,
      options: [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    },
    {
      id: "status",
      label: "Status",
      value: status,
      onChange: setStatus,
      options: [
        { value: "all", label: "All statuses" },
        ...[...new Set((units ?? []).map((u) => u.status))].sort().map((s) => ({ value: s, label: s })),
      ],
    },
  ];

  const isLoading = loadingUnits || loadingProjects;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit no., type, or tower" aria-label="Search units" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setProjectId("all"); setStatus("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Units", value: totals.count },
          { label: "Available", value: totals.available },
          { label: "Sales pipeline", value: totals.pipeline },
          { label: "Registered/possessed", value: totals.completed },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={Home} title="No units match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead label="Unit" sortKey="unitNo" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <TableHead>Project</TableHead>
              <TableHead>Type / Floor</TableHead>
              <SortableHead label="Carpet area" sortKey="area" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Base price" sortKey="price" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((u) => (
              <TableRow key={u.id} className="cursor-pointer" onClick={() => setSelected(u)}>
                <TableCell className="font-medium">{u.unitNo}</TableCell>
                <TableCell className="text-muted-foreground">{projectById.get(u.projectId)?.name ?? u.projectId}</TableCell>
                <TableCell>{u.propertyType}{u.tower ? ` · Tower ${u.tower}` : ""}{u.floor !== undefined ? ` · Fl ${u.floor}` : ""}</TableCell>
                <TableCell className="tabular-nums">{u.areas.carpet} sqft</TableCell>
                <TableCell><Badge variant={UNIT_STATUS_BADGE[u.status]}>{u.status}</Badge></TableCell>
                <TableCell className="tabular-nums">{formatRupeesCompact(u.pricing.basePrice)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? `Unit ${selected.unitNo}` : ""}
        description={selected ? projectById.get(selected.projectId)?.name : undefined}
        fields={
          selected
            ? [
                { label: "Status", value: <Badge variant={UNIT_STATUS_BADGE[selected.status]}>{selected.status}</Badge> },
                { label: "Property type", value: selected.propertyType },
                { label: "Construction status", value: selected.constructionStatus },
                { label: "Carpet / built-up area", value: `${selected.areas.carpet} / ${selected.areas.builtUp} sqft` },
                { label: "Layout", value: `${selected.layout.bedrooms} BHK · ${selected.layout.bathrooms} bath · ${selected.layout.parking} parking` },
                { label: "Facing", value: selected.facing ?? "—" },
                { label: "Base price", value: formatRupees(selected.pricing.basePrice) },
                { label: "Booking amount", value: formatRupees(selected.pricing.bookingAmount) },
                { label: "Listed date", value: formatDate(selected.listedDate) },
              ]
            : []
        }
      />
    </div>
  );
}

function BookingsPanel() {
  const { data: rows, isLoading: loadingBookings } = useQuery({ queryKey: ["analytics", "bookings"], queryFn: bookingsGateway.list });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const { data: citizens, isLoading: loadingCitizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: citizensGateway.list });

  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<{ key: "date" | "status"; dir: SortDir }>({ key: "date", dir: "desc" });
  const [selected, setSelected] = useState<{ booking: Booking; application: Application }>();

  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (rows ?? [])
      .filter((row) => projectId === "all" || unitById.get(row.booking.unitId)?.projectId === projectId)
      .filter((row) => status === "all" || row.booking.status === status)
      .filter((row) => {
        if (!query) return true;
        const unit = unitById.get(row.booking.unitId);
        const citizen = citizenById.get(row.booking.citizenId);
        return [unit?.unitNo, citizen?.name, row.booking.id].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const av = sort.key === "status" ? a.booking.status : a.booking.bookingDate;
        const bv = sort.key === "status" ? b.booking.status : b.booking.bookingDate;
        return compareValues(av, bv, sort.dir);
      });
  }, [rows, projectId, status, search, sort, unitById, citizenById]);

  const totals = useMemo(
    () => ({
      count: filtered.length,
      confirmed: filtered.filter((r) => r.booking.status === "confirmed").length,
      cancelled: filtered.filter((r) => r.booking.status === "cancelled").length,
    }),
    [filtered],
  );

  const filters: FilterDef[] = [
    {
      id: "project",
      label: "Project",
      value: projectId,
      onChange: setProjectId,
      options: [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    },
    {
      id: "status",
      label: "Status",
      value: status,
      onChange: setStatus,
      options: [
        { value: "all", label: "All statuses" },
        ...(["pending-payment", "confirmed", "cancelled"] as const).map((s) => ({ value: s, label: BOOKING_STATUS_LABEL[s] })),
      ],
    },
  ];

  const isLoading = loadingBookings || loadingUnits || loadingProjects || loadingCitizens;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit no. or citizen name" aria-label="Search bookings" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setProjectId("all"); setStatus("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Bookings", value: totals.count },
          { label: "Confirmed", value: totals.confirmed },
          { label: "Cancelled", value: totals.cancelled },
        ]}
      />
      {filtered.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No bookings match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Citizen</TableHead>
              <SortableHead label="Booking date" sortKey="date" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((row) => {
              const unit = unitById.get(row.booking.unitId);
              return (
                <TableRow key={row.booking.id} className="cursor-pointer" onClick={() => setSelected(row)}>
                  <TableCell className="font-medium">{unit?.unitNo ?? row.booking.unitId}</TableCell>
                  <TableCell className="text-muted-foreground">{unit ? projectById.get(unit.projectId)?.name : "—"}</TableCell>
                  <TableCell>{citizenById.get(row.booking.citizenId)?.name ?? row.booking.citizenId}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(row.booking.bookingDate)}</TableCell>
                  <TableCell><Badge variant={BOOKING_STATUS_BADGE[row.booking.status]}>{BOOKING_STATUS_LABEL[row.booking.status]}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? `Booking ${selected.booking.id}` : ""}
        description={selected ? unitById.get(selected.booking.unitId)?.unitNo : undefined}
        fields={
          selected
            ? [
                { label: "Status", value: <Badge variant={BOOKING_STATUS_BADGE[selected.booking.status]}>{BOOKING_STATUS_LABEL[selected.booking.status]}</Badge> },
                { label: "Citizen", value: citizenById.get(selected.booking.citizenId)?.name ?? selected.booking.citizenId },
                { label: "Booking date", value: formatDate(selected.booking.bookingDate) },
                { label: "Balance due period", value: `${selected.booking.balanceDuePeriodDays} days` },
                { label: "Application channel", value: selected.application.channel },
                { label: "Application status", value: APPLICATION_STATUS_LABEL[selected.application.status] },
                { label: "Financing mode", value: selected.application.financingMode ?? "regular" },
              ]
            : []
        }
      />
    </div>
  );
}

function ApplicationsPanel() {
  const { data: applications, isLoading: loadingApps } = useQuery({ queryKey: ["analytics", "applications"], queryFn: applicationsGateway.listForVerification });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const { data: citizens, isLoading: loadingCitizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: citizensGateway.list });

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [channel, setChannel] = useState("all");
  const [sort, setSort] = useState<{ key: "updated" | "status"; dir: SortDir }>({ key: "updated", dir: "desc" });
  const [selected, setSelected] = useState<Application>();

  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (applications ?? [])
      .filter((a) => status === "all" || a.status === status)
      .filter((a) => channel === "all" || a.channel === channel)
      .filter((a) => {
        if (!query) return true;
        const unit = unitById.get(a.unitId);
        const citizen = citizenById.get(a.citizenId);
        return [a.applicant?.fullName, citizen?.name, unit?.unitNo].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const av = sort.key === "status" ? a.status : a.updatedAt;
        const bv = sort.key === "status" ? b.status : b.updatedAt;
        return compareValues(av, bv, sort.dir);
      });
  }, [applications, status, channel, search, sort, unitById, citizenById]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      approved: rows.filter((a) => a.status === "approved").length,
      rejected: rows.filter((a) => a.status === "rejected").length,
      pending: rows.filter((a) => !["approved", "rejected", "draft"].includes(a.status)).length,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "status",
      label: "Status",
      value: status,
      onChange: setStatus,
      options: [
        { value: "all", label: "All statuses" },
        ...(Object.keys(APPLICATION_STATUS_LABEL) as Application["status"][])
          .filter((s) => s !== "draft")
          .map((s) => ({ value: s, label: APPLICATION_STATUS_LABEL[s] })),
      ],
    },
    {
      id: "channel",
      label: "Channel",
      value: channel,
      onChange: setChannel,
      options: [
        { value: "all", label: "All channels" },
        { value: "online", label: "Online" },
        { value: "officer-assisted", label: "Officer-assisted" },
      ],
    },
  ];

  const isLoading = loadingApps || loadingUnits || loadingProjects || loadingCitizens;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by applicant, citizen, or unit no." aria-label="Search applications" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setStatus("all"); setChannel("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Applications", value: totals.count },
          { label: "Approved", value: totals.approved },
          { label: "Pending review", value: totals.pending },
          { label: "Rejected", value: totals.rejected },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="No applications match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Channel</TableHead>
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Updated" sortKey="updated" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => {
              const unit = unitById.get(a.unitId);
              return (
                <TableRow key={a.id} className="cursor-pointer" onClick={() => setSelected(a)}>
                  <TableCell className="font-medium">{a.applicant?.fullName ?? citizenById.get(a.citizenId)?.name ?? a.citizenId}</TableCell>
                  <TableCell className="text-muted-foreground">{unit?.unitNo ?? a.unitId}{unit ? ` · ${projectById.get(unit.projectId)?.name ?? ""}` : ""}</TableCell>
                  <TableCell>{a.channel === "officer-assisted" ? "Officer-assisted" : "Online"}</TableCell>
                  <TableCell><Badge variant={APPLICATION_STATUS_BADGE[a.status]}>{APPLICATION_STATUS_LABEL[a.status]}</Badge></TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(a.updatedAt)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected?.applicant?.fullName ?? citizenById.get(selected?.citizenId ?? "")?.name ?? ""}
        description={selected ? `Application ${selected.id}` : undefined}
        fields={
          selected
            ? [
                { label: "Status", value: <Badge variant={APPLICATION_STATUS_BADGE[selected.status]}>{APPLICATION_STATUS_LABEL[selected.status]}</Badge> },
                { label: "Channel", value: selected.channel === "officer-assisted" ? "Officer-assisted" : "Online" },
                { label: "Unit", value: unitById.get(selected.unitId)?.unitNo ?? selected.unitId },
                { label: "Mobile", value: selected.applicant?.mobile ?? "—" },
                { label: "Aadhaar", value: maskId(selected.applicant?.aadhaar) },
                { label: "PAN", value: maskId(selected.applicant?.pan) },
                { label: "Nominee", value: selected.nominee ? `${selected.nominee.name} (${selected.nominee.relation})` : "—" },
                { label: "Documents on file", value: selected.documents.length },
                { label: "Last updated", value: formatDate(selected.updatedAt) },
              ]
            : []
        }
      />
    </div>
  );
}

function DuesPanel() {
  const { data: ledger, isLoading: loadingLedger } = useQuery({ queryKey: ["analytics", "dues"], queryFn: duesGateway.list });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const { data: citizens, isLoading: loadingCitizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: citizensGateway.list });

  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [settlement, setSettlement] = useState("all");
  const [sort, setSort] = useState<{ key: "payable" | "paid" | "outstanding"; dir: SortDir }>({ key: "outstanding", dir: "desc" });
  const [selected, setSelected] = useState<BookingDuesLedger>();

  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (ledger ?? [])
      .filter((row) => projectId === "all" || unitById.get(row.booking.unitId)?.projectId === projectId)
      .filter((row) => (settlement === "all" ? true : settlement === "settled" ? row.totalOutstanding === 0 : row.totalOutstanding > 0))
      .filter((row) => {
        if (!query) return true;
        const unit = unitById.get(row.booking.unitId);
        const citizen = citizenById.get(row.booking.citizenId);
        return [unit?.unitNo, citizen?.name].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const av = sort.key === "payable" ? a.totalPayable : sort.key === "paid" ? a.totalPaid : a.totalOutstanding;
        const bv = sort.key === "payable" ? b.totalPayable : sort.key === "paid" ? b.totalPaid : b.totalOutstanding;
        return compareValues(av, bv, sort.dir);
      });
  }, [ledger, projectId, settlement, search, sort, unitById, citizenById]);

  const totals = useMemo(
    () => ({
      payable: rows.reduce((sum, r) => sum + r.totalPayable, 0),
      paid: rows.reduce((sum, r) => sum + r.totalPaid, 0),
      outstanding: rows.reduce((sum, r) => sum + r.totalOutstanding, 0),
      settled: rows.filter((r) => r.totalOutstanding === 0).length,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "project",
      label: "Project",
      value: projectId,
      onChange: setProjectId,
      options: [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    },
    {
      id: "settlement",
      label: "Settlement",
      value: settlement,
      onChange: setSettlement,
      options: [
        { value: "all", label: "All" },
        { value: "settled", label: "Settled" },
        { value: "outstanding", label: "Outstanding" },
      ],
    },
  ];

  const isLoading = loadingLedger || loadingUnits || loadingProjects || loadingCitizens;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit no. or citizen name" aria-label="Search dues" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setProjectId("all"); setSettlement("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Total payable", value: formatRupeesCompact(totals.payable) },
          { label: "Total paid", value: formatRupeesCompact(totals.paid) },
          { label: "Total outstanding", value: formatRupeesCompact(totals.outstanding) },
          { label: "Fully settled", value: totals.settled },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={IndianRupee} title="No dues match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Citizen</TableHead>
              <SortableHead label="Payable" sortKey="payable" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Paid" sortKey="paid" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <SortableHead label="Outstanding" sortKey="outstanding" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const unit = unitById.get(row.booking.unitId);
              return (
                <TableRow key={row.booking.id} className="cursor-pointer" onClick={() => setSelected(row)}>
                  <TableCell className="font-medium">{unit?.unitNo ?? row.booking.unitId}</TableCell>
                  <TableCell className="text-muted-foreground">{unit ? projectById.get(unit.projectId)?.name : "—"}</TableCell>
                  <TableCell>{citizenById.get(row.booking.citizenId)?.name ?? row.booking.citizenId}</TableCell>
                  <TableCell className="tabular-nums">{formatRupees(row.totalPayable)}</TableCell>
                  <TableCell className="tabular-nums">{formatRupees(row.totalPaid)}</TableCell>
                  <TableCell className="tabular-nums">
                    <Badge variant={row.totalOutstanding === 0 ? "create" : "approve"}>{formatRupees(row.totalOutstanding)}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? `Dues — ${unitById.get(selected.booking.unitId)?.unitNo ?? selected.booking.unitId}` : ""}
        description={selected ? citizenById.get(selected.booking.citizenId)?.name : undefined}
        fields={
          selected
            ? [
                { label: "Total payable", value: formatRupees(selected.totalPayable) },
                { label: "Total paid", value: formatRupees(selected.totalPaid) },
                { label: "Total outstanding", value: formatRupees(selected.totalOutstanding) },
                ...selected.dues.map((due) => ({
                  label: `${due.head} (${due.status})`,
                  value: `${formatRupees(due.paidAmount)} of ${formatRupees(due.totalPayable)} — due ${formatDate(due.dueDate)}`,
                })),
              ]
            : []
        }
      />
    </div>
  );
}

function RegistrationPendencyPanel() {
  const { data: worklist, isLoading: loadingWorklist } = useQuery({ queryKey: ["analytics", "registration-pendency"], queryFn: registrationGateway.listEligible });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const { data: citizens, isLoading: loadingCitizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: citizensGateway.list });

  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [sort, setSort] = useState<{ key: "daysPending"; dir: SortDir }>({ key: "daysPending", dir: "desc" });
  const [selected, setSelected] = useState<RegistrationWorklistRow>();

  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (worklist ?? [])
      .filter((row) => projectId === "all" || unitById.get(row.booking.unitId)?.projectId === projectId)
      .filter((row) => {
        if (!query) return true;
        const unit = unitById.get(row.booking.unitId);
        const citizen = citizenById.get(row.booking.citizenId);
        return [unit?.unitNo, citizen?.name].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .sort((a, b) => compareValues(registrationAgeingDays(a.deed), registrationAgeingDays(b.deed), sort.dir));
  }, [worklist, projectId, search, sort, unitById, citizenById]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      oldest: rows.length ? Math.max(...rows.map((r) => registrationAgeingDays(r.deed))) : 0,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "project",
      label: "Project",
      value: projectId,
      onChange: setProjectId,
      options: [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    },
  ];

  const isLoading = loadingWorklist || loadingUnits || loadingProjects || loadingCitizens;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit no. or citizen name" aria-label="Search registration pendency" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setProjectId("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Registration-pending", value: totals.count },
          { label: "Oldest pending", value: `${totals.oldest} days` },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={KeyRound} title="Nothing pending" description="Every deed-approved booking has been registered." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Citizen</TableHead>
              <TableHead>Deed version</TableHead>
              <SortableHead label="Days pending" sortKey="daysPending" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const unit = unitById.get(row.booking.unitId);
              return (
                <TableRow key={row.booking.id} className="cursor-pointer" onClick={() => setSelected(row)}>
                  <TableCell className="font-medium">{unit?.unitNo ?? row.booking.unitId}</TableCell>
                  <TableCell className="text-muted-foreground">{unit ? projectById.get(unit.projectId)?.name : "—"}</TableCell>
                  <TableCell>{citizenById.get(row.booking.citizenId)?.name ?? row.booking.citizenId}</TableCell>
                  <TableCell>v{row.deed.version}</TableCell>
                  <TableCell className="tabular-nums">
                    <Badge variant={registrationAgeingDays(row.deed) > 30 ? "destructive" : "approve"}>{registrationAgeingDays(row.deed)} days</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? `Booking ${selected.booking.id}` : ""}
        description={selected ? unitById.get(selected.booking.unitId)?.unitNo : undefined}
        fields={
          selected
            ? [
                { label: "Citizen", value: citizenById.get(selected.booking.citizenId)?.name ?? selected.booking.citizenId },
                { label: "Deed status", value: selected.deed.status },
                { label: "Deed version", value: selected.deed.version },
                { label: "Allotment letter version", value: selected.letter?.version ?? "—" },
                { label: "Days pending since deed approval", value: `${registrationAgeingDays(selected.deed)} days` },
                { label: "Booking amount due", value: selected.due ? `${formatRupees(selected.due.paidAmount)} of ${formatRupees(selected.due.totalPayable)}` : "—" },
              ]
            : []
        }
      />
    </div>
  );
}

function PossessionPendencyPanel() {
  const { data: worklist, isLoading: loadingWorklist } = useQuery({ queryKey: ["analytics", "possession-pendency"], queryFn: possessionGateway.listEligible });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["analytics", "units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["analytics", "projects"], queryFn: projectsGateway.list });
  const { data: citizens, isLoading: loadingCitizens } = useQuery({ queryKey: ["analytics", "citizens"], queryFn: citizensGateway.list });

  const [search, setSearch] = useState("");
  const [projectId, setProjectId] = useState("all");
  const [sort, setSort] = useState<{ key: "daysPending"; dir: SortDir }>({ key: "daysPending", dir: "desc" });
  const [selected, setSelected] = useState<PossessionWorklistRow>();

  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);
  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const citizenById = useMemo(() => new Map((citizens ?? []).map((c) => [c.id, c])), [citizens]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (worklist ?? [])
      .filter((row) => projectId === "all" || unitById.get(row.booking.unitId)?.projectId === projectId)
      .filter((row) => {
        if (!query) return true;
        const unit = unitById.get(row.booking.unitId);
        const citizen = citizenById.get(row.booking.citizenId);
        return [unit?.unitNo, citizen?.name].filter(Boolean).join(" ").toLowerCase().includes(query);
      })
      .sort((a, b) => compareValues(possessionAgeingDays(a.registration), possessionAgeingDays(b.registration), sort.dir));
  }, [worklist, projectId, search, sort, unitById, citizenById]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      oldest: rows.length ? Math.max(...rows.map((r) => possessionAgeingDays(r.registration))) : 0,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "project",
      label: "Project",
      value: projectId,
      onChange: setProjectId,
      options: [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    },
  ];

  const isLoading = loadingWorklist || loadingUnits || loadingProjects || loadingCitizens;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by unit no. or citizen name" aria-label="Search possession pendency" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setProjectId("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Possession-pending", value: totals.count },
          { label: "Oldest pending", value: `${totals.oldest} days` },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={PackageCheck} title="Nothing pending" description="Every registration-completed booking has been possessed." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Citizen</TableHead>
              <TableHead>Registration completed</TableHead>
              <SortableHead label="Days pending" sortKey="daysPending" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const unit = unitById.get(row.booking.unitId);
              return (
                <TableRow key={row.booking.id} className="cursor-pointer" onClick={() => setSelected(row)}>
                  <TableCell className="font-medium">{unit?.unitNo ?? row.booking.unitId}</TableCell>
                  <TableCell className="text-muted-foreground">{unit ? projectById.get(unit.projectId)?.name : "—"}</TableCell>
                  <TableCell>{citizenById.get(row.booking.citizenId)?.name ?? row.booking.citizenId}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(row.registration.completedAt)}</TableCell>
                  <TableCell className="tabular-nums">
                    <Badge variant={possessionAgeingDays(row.registration) > 30 ? "destructive" : "approve"}>{possessionAgeingDays(row.registration)} days</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? `Booking ${selected.booking.id}` : ""}
        description={selected ? unitById.get(selected.booking.unitId)?.unitNo : undefined}
        fields={
          selected
            ? [
                { label: "Citizen", value: citizenById.get(selected.booking.citizenId)?.name ?? selected.booking.citizenId },
                { label: "Registration number", value: selected.registration.registrationNumber ?? "—" },
                { label: "Registration date", value: formatDate(selected.registration.registrationDate) },
                { label: "SRO", value: selected.registration.sroName ?? "—" },
                { label: "Days pending since registration", value: `${possessionAgeingDays(selected.registration)} days` },
              ]
            : []
        }
      />
    </div>
  );
}

function AuditLogPanel() {
  const { data: events, isLoading: loadingEvents } = useQuery({ queryKey: ["analytics", "access-audit"], queryFn: accessAuditGateway.list });
  const { data: persons, isLoading: loadingPersons } = useQuery({ queryKey: ["analytics", "persons"], queryFn: personsGateway.list });
  const { data: posts, isLoading: loadingPosts } = useQuery({ queryKey: ["analytics", "posts"], queryFn: postsGateway.list });
  const { data: roles, isLoading: loadingRoles } = useQuery({ queryKey: ["analytics", "roles"], queryFn: rolesGateway.list });

  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState("all");
  const [sort, setSort] = useState<{ key: "timestamp"; dir: SortDir }>({ key: "timestamp", dir: "desc" });
  const [selected, setSelected] = useState<AccessAuditEvent>();

  const personById = useMemo(() => new Map((persons ?? []).map((p) => [p.id, p])), [persons]);
  const postById = useMemo(() => new Map((posts ?? []).map((p) => [p.id, p])), [posts]);
  const roleById = useMemo(() => new Map((roles ?? []).map((r) => [r.id, r])), [roles]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (events ?? [])
      .filter((e) => outcome === "all" || e.outcome === outcome)
      .filter((e) => {
        if (!query) return true;
        const haystack = [personById.get(e.personId)?.name, postById.get(e.postId ?? "")?.title, e.eventType, e.sourceContext].filter(Boolean).join(" ").toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => compareValues(a.timestamp, b.timestamp, sort.dir));
  }, [events, outcome, search, sort, personById, postById]);

  const totals = useMemo(
    () => ({
      count: rows.length,
      success: rows.filter((e) => e.outcome === "success").length,
      failure: rows.filter((e) => e.outcome === "failure").length,
    }),
    [rows],
  );

  const filters: FilterDef[] = [
    {
      id: "outcome",
      label: "Outcome",
      value: outcome,
      onChange: setOutcome,
      options: [
        { value: "all", label: "All outcomes" },
        { value: "success", label: "Success" },
        { value: "failure", label: "Failure" },
      ],
    },
  ];

  const isLoading = loadingEvents || loadingPersons || loadingPosts || loadingRoles;
  if (isLoading) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <SearchField value={search} onChange={setSearch} placeholder="Search by person, post, or context" aria-label="Search audit log" />
        <FilterBar filters={filters} onClearAll={() => { setSearch(""); setOutcome("all"); }} />
      </div>
      <ReportTotals
        items={[
          { label: "Events", value: totals.count },
          { label: "Success", value: totals.success },
          { label: "Failure", value: totals.failure },
        ]}
      />
      {rows.length === 0 ? (
        <EmptyState icon={ShieldAlert} title="No audit events match" description="Adjust filters to widen the result." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <SortableHead label="Timestamp" sortKey="timestamp" sort={sort} onSort={(k) => setSort(toggleSort(sort, k))} />
              <TableHead>Person</TableHead>
              <TableHead>Post / Role</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Outcome</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((e) => {
              const post = postById.get(e.postId ?? "");
              const role = roleById.get(e.roleId ?? "");
              return (
                <TableRow key={e.id} className="cursor-pointer" onClick={() => setSelected(e)}>
                  <TableCell className="text-muted-foreground whitespace-nowrap">{formatDateTime(e.timestamp)}</TableCell>
                  <TableCell className="font-medium">{personById.get(e.personId)?.name ?? e.personId}</TableCell>
                  <TableCell>{post ? <>{post.title}{role ? <span className="text-muted-foreground"> · {role.name}</span> : null}</> : <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell>{e.eventType}</TableCell>
                  <TableCell><Badge variant={e.outcome === "success" ? "view" : "destructive"}>{e.outcome}</Badge></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      <DetailSheet
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(undefined)}
        title={selected ? personById.get(selected.personId)?.name ?? selected.personId : ""}
        description={selected ? formatDateTime(selected.timestamp) : undefined}
        fields={
          selected
            ? [
                { label: "Event type", value: selected.eventType },
                { label: "Outcome", value: <Badge variant={selected.outcome === "success" ? "view" : "destructive"}>{selected.outcome}</Badge> },
                { label: "Post", value: postById.get(selected.postId ?? "")?.title ?? "—" },
                { label: "Role", value: roleById.get(selected.roleId ?? "")?.name ?? "—" },
                { label: "Source context", value: selected.sourceContext },
                { label: "Detail", value: selected.detail ?? "—" },
              ]
            : []
        }
      />
    </div>
  );
}

function ReportPanel({ id }: { id: ReportId }) {
  switch (id) {
    case "projects":
      return <ProjectsPanel />;
    case "units":
      return <UnitsPanel />;
    case "bookings":
      return <BookingsPanel />;
    case "applications":
      return <ApplicationsPanel />;
    case "dues":
      return <DuesPanel />;
    case "registration-pendency":
      return <RegistrationPendencyPanel />;
    case "possession-pendency":
      return <PossessionPendencyPanel />;
    case "audit-log":
      return <AuditLogPanel />;
  }
}

/** F14-006 — Standard Operational Reports (List). Every figure reads live from the same gateways Modules 03–11 already expose (component-map.md) — nothing here is stored or mutated. */
export function StandardReports() {
  const { identity } = useIdentity();
  const badge = usePermission("14");
  const available = useMemo(() => (badge === "—" ? [] : reportsFor(identity.kind)), [badge, identity.kind]);
  const [activeId, setActiveId] = useState<ReportId | undefined>(available[0]?.id);

  useEffect(() => {
    if (!available.some((r) => r.id === activeId)) setActiveId(available[0]?.id);
  }, [available, activeId]);

  if (available.length === 0) {
    return (
      <PageContainer>
        <PageHeader title="Standard Operational Reports" description="Packaged operational registers — F14-006." />
        <EmptyState
          icon={ShieldOff}
          title="No operational reports available"
          description="Your role has no packaged report scoped to it. Report access follows Module 01's role mapping."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Standard Operational Reports"
        description="Packaged, filterable operational registers — figures reconcile to the source module records (F14-006)."
      />
      <Tabs value={activeId} onValueChange={(v) => setActiveId(v as ReportId)}>
        <TabsList className="h-auto flex-wrap justify-start">
          {available.map((r) => (
            <TabsTrigger key={r.id} value={r.id} className="gap-1.5">
              <r.icon className="size-4" />
              {r.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {available.map((r) => (
          <TabsContent key={r.id} value={r.id} className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">{r.description}</p>
            <ReportPanel id={r.id} />
          </TabsContent>
        ))}
      </Tabs>
    </PageContainer>
  );
}
