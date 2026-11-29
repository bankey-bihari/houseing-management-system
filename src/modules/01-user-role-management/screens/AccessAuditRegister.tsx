import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, ShieldQuestion } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { accessAuditGateway, personsGateway, postsGateway, rolesGateway } from "../mocks/gateway";
import type { AccessAuditEvent, AccessAuditEventType } from "@/domain/types";

const EVENT_TYPE_LABEL: Record<AccessAuditEventType, string> = {
  login: "Login",
  logout: "Logout",
  "failed-auth": "Failed Login",
  timeout: "Session Timeout",
  "post-switch": "Post Switch",
  "privileged-access": "Privileged Access",
};

const OUTCOME_BADGE: Record<AccessAuditEvent["outcome"], "view" | "destructive"> = {
  success: "view",
  failure: "destructive",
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
  { value: "success", label: "Success" },
  { value: "failure", label: "Failure" },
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

/** F01-006 — Login History & Access Audit: Access Audit Register (List). Non-editable — read-only by business rule. */
export function AccessAuditRegister() {
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("30d");
  const [personId, setPersonId] = useState("all");
  const [postId, setPostId] = useState("all");
  const [roleId, setRoleId] = useState("all");
  const [outcome, setOutcome] = useState("all");

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["accessAuditEvents"],
    queryFn: accessAuditGateway.list,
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
      if (outcome !== "all" && event.outcome !== outcome) return false;
      if (query) {
        const haystack = [
          personById.get(event.personId)?.name,
          postById.get(event.postId ?? "")?.title,
          roleById.get(event.roleId ?? "")?.name,
          EVENT_TYPE_LABEL[event.eventType],
          event.sourceContext,
          event.detail,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [events, period, personId, postId, roleId, outcome, search, personById, postById, roleById]);

  const filters: FilterDef[] = [
    { id: "period", label: "Period", value: period, onChange: setPeriod, options: PERIOD_OPTIONS },
    { id: "person", label: "Person", value: personId, onChange: setPersonId, options: personOptions },
    { id: "post", label: "Post", value: postId, onChange: setPostId, options: postOptions },
    { id: "role", label: "Role", value: roleId, onChange: setRoleId, options: roleOptions },
    { id: "outcome", label: "Outcome", value: outcome, onChange: setOutcome, options: OUTCOME_OPTIONS },
  ];

  const handleExport = () => {
    const header = ["Timestamp", "Person", "Post", "Role", "Event Type", "Outcome", "Source", "Detail"];
    const rows = filteredEvents.map((event) => [
      formatTimestamp(event.timestamp),
      personById.get(event.personId)?.name ?? event.personId,
      postById.get(event.postId ?? "")?.title ?? "—",
      roleById.get(event.roleId ?? "")?.name ?? "—",
      EVENT_TYPE_LABEL[event.eventType],
      event.outcome,
      event.sourceContext,
      event.detail ?? "",
    ]);
    downloadCsv(`access-audit-register-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Access Audit Register"
        description="Read-only login, logout, and privileged-access history with Post/Role session context — F01-006."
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
          placeholder="Search by person, post, role, or context"
          aria-label="Search audit events"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setPeriod("30d");
            setPersonId("all");
            setPostId("all");
            setRoleId("all");
            setOutcome("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredEvents.length === 0 ? (
        <EmptyState
          icon={ShieldQuestion}
          title="No audit events found"
          description="No login or access events match the selected filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Person</TableHead>
              <TableHead>Post / Role</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Context</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredEvents.map((event) => {
              const person = personById.get(event.personId);
              const post = postById.get(event.postId ?? "");
              const role = roleById.get(event.roleId ?? "");
              return (
                <TableRow key={event.id}>
                  <TableCell className="text-muted-foreground whitespace-nowrap">
                    {formatTimestamp(event.timestamp)}
                  </TableCell>
                  <TableCell className="font-medium">{person?.name ?? event.personId}</TableCell>
                  <TableCell>
                    {post ? (
                      <>
                        {post.title}
                        {role ? <span className="text-muted-foreground"> · {role.name}</span> : null}
                      </>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{EVENT_TYPE_LABEL[event.eventType]}</TableCell>
                  <TableCell>
                    <Badge variant={OUTCOME_BADGE[event.outcome]}>{event.outcome}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {event.sourceContext}
                    {event.detail ? <div className="text-xs">{event.detail}</div> : null}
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
