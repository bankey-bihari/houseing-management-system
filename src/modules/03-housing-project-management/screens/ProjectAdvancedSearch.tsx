import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Download, SearchX, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { projectsGateway } from "../mocks/gateway";
import type { Project, ProjectApprovalHistoryEntry, ProjectPublishHistoryEntry } from "@/domain/types";

type ProjectEvent = (ProjectApprovalHistoryEntry | ProjectPublishHistoryEntry) & { category: "Approval" | "Publication" };

type EventTypeKey =
  | "submitted"
  | "approved"
  | "rejected"
  | "sent-back"
  | "hold"
  | "delegated"
  | "reassigned"
  | "published"
  | "unpublished"
  | "other";

const EVENT_TYPE_LABEL: Record<EventTypeKey, string> = {
  submitted: "Submitted for Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back for Clarification",
  hold: "Placed on Hold",
  delegated: "Delegated",
  reassigned: "Reassigned",
  published: "Published",
  unpublished: "Unpublished",
  other: "Other",
};

function classifyEvent(action: string): EventTypeKey {
  if (action === "Submitted for approval") return "submitted";
  if (action === "Approved") return "approved";
  if (action === "Rejected") return "rejected";
  if (action === "Sent back for clarification") return "sent-back";
  if (action === "Placed on hold") return "hold";
  if (action.startsWith("Delegated to")) return "delegated";
  if (action.startsWith("Reassigned to")) return "reassigned";
  if (action === "Published") return "published";
  if (action === "Unpublished") return "unpublished";
  return "other";
}

const STATUS_LABEL: Record<Project["status"], string> = {
  draft: "Draft",
  "pending-approval": "Pending Approval",
  approved: "Approved",
  published: "Published",
  archived: "Archived",
};

const STATUS_BADGE: Record<Project["status"], "outline" | "secondary" | "view" | "destructive"> = {
  draft: "outline",
  "pending-approval": "secondary",
  approved: "view",
  published: "view",
  archived: "destructive",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  ...(Object.keys(STATUS_LABEL) as Project["status"][]).map((s) => ({ value: s, label: STATUS_LABEL[s] })),
];

function projectEvents(project: Project): ProjectEvent[] {
  return [
    ...project.history.map((entry) => ({ ...entry, category: "Approval" as const })),
    ...project.publishHistory.map((entry) => ({ ...entry, category: "Publication" as const })),
  ];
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

/**
 * F03-004 (scoped) — Project Advanced Search: the register-level half of
 * F03-004 (ProjectHistoryTimeline is the per-project detail half). Filters
 * projects down to those with at least one approval/publish event matching
 * the active Approver / Event Type / date-range combination — a single
 * matching event, not independently OR'd criteria — then lists matching
 * projects with filtered CSV export, following AccessAuditRegister's
 * SearchField + FilterBar + local CSV-export precedent (Module 01).
 */
export function ProjectAdvancedSearch() {
  const navigate = useNavigate();
  const { identity } = useIdentity();
  const badge = usePermission("03");
  const canView = identity.kind !== "citizen" && badge !== "—";

  const [search, setSearch] = useState("");
  const [layout, setLayout] = useState("all");
  const [zone, setZone] = useState("all");
  const [status, setStatus] = useState("all");
  const [approver, setApprover] = useState("all");
  const [eventType, setEventType] = useState("all");
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();

  const { data: projects, isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsGateway.list,
    enabled: canView,
  });

  const layoutOptions = useMemo(() => {
    const values = new Set((projects ?? []).map((p) => p.layout).filter((v): v is string => !!v));
    return [{ value: "all", label: "All layouts" }, ...[...values].sort().map((v) => ({ value: v, label: v }))];
  }, [projects]);

  const zoneOptions = useMemo(() => {
    const values = new Set((projects ?? []).map((p) => p.location.zone));
    return [{ value: "all", label: "All zones" }, ...[...values].sort().map((v) => ({ value: v, label: v }))];
  }, [projects]);

  const approverOptions = useMemo(() => {
    const values = new Set<string>();
    for (const p of projects ?? []) {
      if (p.assignedTo) values.add(p.assignedTo);
      for (const event of projectEvents(p)) values.add(event.actor);
    }
    return [{ value: "all", label: "All approvers" }, ...[...values].sort().map((v) => ({ value: v, label: v }))];
  }, [projects]);

  const eventTypeOptions = [
    { value: "all", label: "All event types" },
    ...(Object.keys(EVENT_TYPE_LABEL) as EventTypeKey[]).map((k) => ({ value: k, label: EVENT_TYPE_LABEL[k] })),
  ];

  const hasEventFilter = approver !== "all" || eventType !== "all" || !!dateFrom || !!dateTo;

  function matchingEvent(project: Project): ProjectEvent | undefined {
    const events = projectEvents(project).sort((a, b) => b.at.localeCompare(a.at));
    if (!hasEventFilter) return events[0];
    return events.find((event) => {
      if (approver !== "all" && event.actor !== approver) return false;
      if (eventType !== "all" && classifyEvent(event.action) !== eventType) return false;
      const at = new Date(event.at);
      if (dateFrom && at < dateFrom) return false;
      if (dateTo && at > new Date(dateTo.getTime() + 86_400_000 - 1)) return false;
      return true;
    });
  }

  const results = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (projects ?? [])
      .map((project) => ({ project, matched: matchingEvent(project) }))
      .filter(({ project, matched }) => {
        if (query && !`${project.id} ${project.name}`.toLowerCase().includes(query)) return false;
        if (layout !== "all" && project.layout !== layout) return false;
        if (zone !== "all" && project.location.zone !== zone) return false;
        if (status !== "all" && project.status !== status) return false;
        if (hasEventFilter && !matched) return false;
        return true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, search, layout, zone, status, approver, eventType, dateFrom, dateTo]);

  const filters: FilterDef[] = [
    { id: "layout", label: "Layout", value: layout, onChange: setLayout, options: layoutOptions },
    { id: "zone", label: "Zone", value: zone, onChange: setZone, options: zoneOptions },
    { id: "status", label: "Status", value: status, onChange: setStatus, options: STATUS_OPTIONS },
    { id: "approver", label: "Approver", value: approver, onChange: setApprover, options: approverOptions },
    { id: "eventType", label: "Event Type", value: eventType, onChange: setEventType, options: eventTypeOptions },
  ];

  function clearAll() {
    setSearch("");
    setLayout("all");
    setZone("all");
    setStatus("all");
    setApprover("all");
    setEventType("all");
    setDateFrom(undefined);
    setDateTo(undefined);
  }

  function handleExport() {
    const header = ["Project Code", "Name", "Layout", "Zone", "Status", "Matched Event", "Actor", "Event Date"];
    const rows = results.map(({ project, matched }) => [
      project.id,
      project.name,
      project.layout ?? "—",
      project.location.zone,
      STATUS_LABEL[project.status],
      matched ? matched.action : "—",
      matched ? matched.actor : "—",
      matched ? format(new Date(matched.at), "d MMM yyyy, h:mm a") : "—",
    ]);
    downloadCsv(`project-advanced-search-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  }

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Project search not available"
          description="This identity has no access to Module 03 — switch to an Engineering Section, Approver, or oversight identity."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Project Advanced Search"
        description="Cross-field filter, date range, and filtered export across project history — F03-004."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={isLoading || results.length === 0}>
            <Download aria-hidden />
            Export CSV
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by project code or name"
          aria-label="Search projects"
        />
        <FilterBar filters={filters} onClearAll={clearAll} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Event date range:</span>
          <DatePicker value={dateFrom} onChange={setDateFrom} placeholder="From" className="w-[160px]" />
          <DatePicker value={dateTo} onChange={setDateTo} placeholder="To" className="w-[160px]" disabled={(d) => (dateFrom ? d < dateFrom : false)} />
        </div>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No projects found"
          description="No project matches the selected filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project</TableHead>
              <TableHead>Layout</TableHead>
              <TableHead>Zone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Matched Event</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map(({ project, matched }) => (
              <TableRow key={project.id}>
                <TableCell>
                  <div className="font-medium">{project.name}</div>
                  <div className="text-sm text-muted-foreground">{project.id}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">{project.layout ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{project.location.zone}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE[project.status]} className="capitalize">
                    {STATUS_LABEL[project.status]}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {matched ? (
                    <>
                      {matched.action}
                      <div className="text-xs">
                        {matched.actor} · {format(new Date(matched.at), "d MMM yyyy")}
                      </div>
                    </>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => navigate(`../${project.id}/history`)}>
                    View History
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
