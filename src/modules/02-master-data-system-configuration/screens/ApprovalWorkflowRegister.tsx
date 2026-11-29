import { Fragment, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ClipboardList, Plus, ShieldOff } from "lucide-react";

import { usePermission, useCanAct } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { ApprovalProcessType, ApprovalWorkflowDefinition, Post } from "@/domain/types";
import { approvalWorkflowsGateway } from "../mocks/gateway";
import { postsGateway } from "@/modules/01-user-role-management/mocks/gateway";

const NEW_WORKFLOW_PATH = "/console/master-data/workflows/new";

const PROCESS_TYPE_META: Record<ApprovalProcessType, string> = {
  "project-publish": "Project Publish",
  "application-booking": "Application / Booking",
  "notification-publish": "Notification Publish",
  "unit-change-request": "Unit Change Request",
  cancellation: "Cancellation",
  noc: "Bank Loan / NOC",
};

const PROCESS_TYPES = Object.keys(PROCESS_TYPE_META) as ApprovalProcessType[];

const STATUS_BADGE: Record<ApprovalWorkflowDefinition["status"], "secondary" | "create" | "outline"> = {
  draft: "secondary",
  active: "create",
  inactive: "outline",
};

function postTitles(postIds: string[], postsById: Map<string, Post>): string {
  return postIds.map((id) => postsById.get(id)?.title ?? id).join(", ");
}

/** F02-004 — Approval Workflow Register: active definition per process/module, with each process's configuration history rendered via the shared Timeline component. */
export function ApprovalWorkflowRegister() {
  const permission = usePermission("02");
  const canAct = useCanAct("02");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ApprovalWorkflowDefinition["status"]>("all");
  const [expandedType, setExpandedType] = useState<ApprovalProcessType | null>(null);

  const { data: workflows, isLoading: loadingWorkflows } = useQuery({
    queryKey: ["approvalWorkflows"],
    queryFn: approvalWorkflowsGateway.list,
  });
  const { data: posts, isLoading: loadingPosts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });

  const postsById = useMemo(() => new Map((posts ?? []).map((p) => [p.id, p])), [posts]);

  const byProcessType = useMemo(() => {
    const map = new Map<ApprovalProcessType, ApprovalWorkflowDefinition[]>();
    for (const type of PROCESS_TYPES) map.set(type, []);
    for (const wf of workflows ?? []) {
      map.get(wf.processType)?.push(wf);
    }
    for (const versions of map.values()) {
      versions.sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime());
    }
    return map;
  }, [workflows]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return PROCESS_TYPES.filter((type) => {
      const versions = byProcessType.get(type) ?? [];
      const active = versions.find((v) => v.status === "active");
      if (statusFilter !== "all") {
        if (statusFilter === "active" && !active) return false;
        if (statusFilter !== "active" && !versions.some((v) => v.status === statusFilter)) return false;
      }
      if (!query) return true;
      const label = PROCESS_TYPE_META[type].toLowerCase();
      const mappedPosts = versions.flatMap((v) => v.levels.flatMap((lvl) => postTitles(lvl.postIds, postsById))).join(" ").toLowerCase();
      return label.includes(query) || mappedPosts.includes(query);
    });
  }, [byProcessType, search, statusFilter, postsById]);

  const isLoading = loadingWorkflows || loadingPosts;

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Master Data & System Configuration"
          description="Your current identity doesn't have access to approval workflows."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Approval Workflow Register"
        description="Active definitions per process/module, with configuration history — F02-004."
        actions={
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as typeof statusFilter)}>
              <SelectTrigger className="w-[150px]" aria-label="Status filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            {canAct ? (
              <Button asChild size="sm">
                <Link to={NEW_WORKFLOW_PATH}>
                  <Plus className="size-4" />
                  New workflow
                </Link>
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by process or mapped Post"
        aria-label="Search approval workflows"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No processes found" description="No process matches your filters." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Process</TableHead>
              <TableHead>Active definition</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Versions</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((type) => {
              const versions = byProcessType.get(type) ?? [];
              const active = versions.find((v) => v.status === "active");
              const latest = versions.at(-1);
              const isExpanded = expandedType === type;

              const timelineSteps: TimelineStep[] = versions.map((wf, index) => ({
                id: wf.id,
                title: `Version ${index + 1} — ${wf.status[0].toUpperCase()}${wf.status.slice(1)}`,
                description: `${wf.updatedBy} · ${wf.levels.length} level(s) mapped to ${wf.levels
                  .flatMap((lvl) => postTitles(lvl.postIds, postsById))
                  .join(", ")} · Actions: ${wf.actions.join(", ")}`,
                timestamp: format(new Date(wf.updatedAt), "d MMM yyyy, h:mm a"),
                status: wf.status === "active" ? "current" : "complete",
              }));

              return (
                <Fragment key={type}>
                  <TableRow>
                    <TableCell className="font-medium">{PROCESS_TYPE_META[type]}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {active
                        ? `${active.levels.length} level(s) — ${active.levels
                            .flatMap((lvl) => postTitles(lvl.postIds, postsById))
                            .join(", ")}`
                        : "No active definition"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={active ? STATUS_BADGE.active : latest ? STATUS_BADGE[latest.status] : "outline"} className="capitalize">
                        {active ? "active" : latest ? latest.status : "not configured"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{versions.length}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={versions.length === 0}
                        onClick={() => setExpandedType(isExpanded ? null : type)}
                      >
                        {isExpanded ? "Close" : "History"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow>
                      <TableCell colSpan={5} className="bg-muted/30">
                        <div className="py-2">
                          <p className="mb-2 text-sm font-medium">Configuration History</p>
                          <Timeline steps={timelineSteps} />
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
