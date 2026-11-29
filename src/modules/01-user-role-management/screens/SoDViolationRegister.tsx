import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ShieldAlert } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { personsGateway, postsGateway, rolesGateway, sodViolationGateway } from "../mocks/gateway";
import type { SodViolationEvent } from "@/domain/types";

const OUTCOME_LABEL: Record<SodViolationEvent["outcome"], string> = {
  blocked: "Blocked",
  "exception-approved": "Exception Approved",
};

const OUTCOME_BADGE: Record<SodViolationEvent["outcome"], "destructive" | "view"> = {
  blocked: "destructive",
  "exception-approved": "view",
};

const CONFLICT_TYPE_LABEL: Record<SodViolationEvent["conflictType"], string> = {
  role: "Role",
  post: "Post",
};

const PERIOD_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];

const PERIOD_DAYS: Record<string, number> = { today: 0, "7d": 7, "30d": 30, "90d": 90 };

const OUTCOME_OPTIONS = [
  { value: "all", label: "All outcomes" },
  { value: "blocked", label: "Blocked" },
  { value: "exception-approved", label: "Exception Approved" },
];

const CONFLICT_TYPE_OPTIONS = [
  { value: "all", label: "All conflict types" },
  { value: "role", label: "Role" },
  { value: "post", label: "Post" },
];

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isWithinPeriod(iso: string, period: string): boolean {
  if (period === "all") return true;
  const days = PERIOD_DAYS[period];
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setHours(0, 0, 0, 0);
  return new Date(iso) >= cutoff;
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

/** F01-007 — Segregation-of-Duties Enforcement: SoD Violation Register (List). Read-only — Super Admin/Auditor per the module access matrix. */
export function SoDViolationRegister() {
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("90d");
  const [personId, setPersonId] = useState("all");
  const [postId, setPostId] = useState("all");
  const [roleId, setRoleId] = useState("all");
  const [conflictType, setConflictType] = useState("all");
  const [outcome, setOutcome] = useState("all");

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["sodViolationEvents"],
    queryFn: sodViolationGateway.list,
  });
  const { data: persons, isLoading: personsLoading } = useQuery({ queryKey: ["persons"], queryFn: personsGateway.list });
  const { data: posts, isLoading: postsLoading } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });
  const { data: roles, isLoading: rolesLoading } = useQuery({ queryKey: ["roles"], queryFn: rolesGateway.list });
  const isLoading = eventsLoading || personsLoading || postsLoading || rolesLoading;

  const personById = useMemo(() => new Map((persons ?? []).map((p) => [p.id, p])), [persons]);
  const postById = useMemo(() => new Map((posts ?? []).map((p) => [p.id, p])), [posts]);
  const roleById = useMemo(() => new Map((roles ?? []).map((r) => [r.id, r])), [roles]);

  const personOptions = useMemo(
    () => [{ value: "all", label: "All persons" }, ...(persons ?? []).map((p) => ({ value: p.id, label: p.name }))],
    [persons],
  );
  const postOptions = useMemo(
    () => [{ value: "all", label: "All posts" }, ...(posts ?? []).map((p) => ({ value: p.id, label: p.title }))],
    [posts],
  );
  const roleOptions = useMemo(
    () => [{ value: "all", label: "All roles" }, ...(roles ?? []).map((r) => ({ value: r.id, label: r.name }))],
    [roles],
  );

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (events ?? []).filter((event) => {
      if (!isWithinPeriod(event.timestamp, period)) return false;
      if (personId !== "all" && event.personId !== personId) return false;
      if (postId !== "all" && event.postId !== postId) return false;
      if (roleId !== "all" && event.roleId !== roleId) return false;
      if (conflictType !== "all" && event.conflictType !== conflictType) return false;
      if (outcome !== "all" && event.outcome !== outcome) return false;
      if (query) {
        const haystack = [
          personById.get(event.personId)?.name,
          postById.get(event.postId)?.title,
          roleById.get(event.roleId ?? "")?.name,
          event.process,
          event.action,
          CONFLICT_TYPE_LABEL[event.conflictType],
          event.exceptionReason,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [events, period, personId, postId, roleId, conflictType, outcome, search, personById, postById, roleById]);

  const filters: FilterDef[] = [
    { id: "period", label: "Period", value: period, onChange: setPeriod, options: PERIOD_OPTIONS },
    { id: "person", label: "Person", value: personId, onChange: setPersonId, options: personOptions },
    { id: "post", label: "Post", value: postId, onChange: setPostId, options: postOptions },
    { id: "role", label: "Role", value: roleId, onChange: setRoleId, options: roleOptions },
    { id: "conflictType", label: "Conflict Type", value: conflictType, onChange: setConflictType, options: CONFLICT_TYPE_OPTIONS },
    { id: "outcome", label: "Outcome", value: outcome, onChange: setOutcome, options: OUTCOME_OPTIONS },
  ];

  const handleExport = () => {
    const header = ["Timestamp", "Person", "Post", "Role", "Process", "Action", "Conflict Type", "Outcome", "Exception Reason", "Exception Approved By"];
    const rows = filteredEvents.map((event) => [
      formatTimestamp(event.timestamp),
      personById.get(event.personId)?.name ?? event.personId,
      postById.get(event.postId)?.title ?? event.postId,
      roleById.get(event.roleId ?? "")?.name ?? "—",
      event.process,
      event.action,
      CONFLICT_TYPE_LABEL[event.conflictType],
      OUTCOME_LABEL[event.outcome],
      event.exceptionReason ?? "",
      event.exceptionApprovedBy ? (personById.get(event.exceptionApprovedBy)?.name ?? event.exceptionApprovedBy) : "",
    ]);
    downloadCsv(`sod-violation-register-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  return (
    <PageContainer>
      <PageHeader
        title="SoD Violation Register"
        description="Read-only log of blocked segregation-of-duties attempts and approved exceptions — F01-007."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={isLoading || filteredEvents.length === 0}>
            <Download aria-hidden />
            Export CSV
          </Button>
        }
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by person, post, role, process, or action"
          aria-label="Search SoD violations"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setPeriod("90d");
            setPersonId("all");
            setPostId("all");
            setRoleId("all");
            setConflictType("all");
            setOutcome("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No SoD violations found"
          description="No blocked actions or approved exceptions match the selected filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Person</TableHead>
              <TableHead>Post / Role</TableHead>
              <TableHead>Process</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Conflict Type</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Exception</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvents.map((event) => {
              const person = personById.get(event.personId);
              const post = postById.get(event.postId);
              const role = roleById.get(event.roleId ?? "");
              const approver = event.exceptionApprovedBy ? personById.get(event.exceptionApprovedBy) : undefined;
              return (
                <TableRow key={event.id}>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {formatTimestamp(event.timestamp)}
                  </TableCell>
                  <TableCell className="font-medium">{person?.name ?? event.personId}</TableCell>
                  <TableCell>
                    {post?.title ?? event.postId}
                    {role ? <span className="text-muted-foreground"> · {role.name}</span> : null}
                  </TableCell>
                  <TableCell>{event.process}</TableCell>
                  <TableCell>{event.action}</TableCell>
                  <TableCell className="text-muted-foreground">{CONFLICT_TYPE_LABEL[event.conflictType]}</TableCell>
                  <TableCell>
                    <Badge variant={OUTCOME_BADGE[event.outcome]}>{OUTCOME_LABEL[event.outcome]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {event.exceptionReason ? (
                      <>
                        {event.exceptionReason}
                        {approver ? <div className="text-xs">Approved by {approver.name}</div> : null}
                      </>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
