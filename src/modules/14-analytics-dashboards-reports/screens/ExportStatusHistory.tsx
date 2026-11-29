import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  ShieldOff,
  XCircle,
} from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import type { ExportRecord } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar } from "@/shared/components/FilterBar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { exportsGateway, type ExportRequestInput } from "../mocks/gateway";
import { AUTHORIZED_VIEW, loadFilterContext, type AnalyticsView } from "./AnalyticsShell";

/**
 * F14-008 — Export Status & History. The reusable PDF/Excel export
 * framework: format selection, async generation status, authorized
 * retrieval, and export audit history. Any dashboard/report screen (F14-002
 * through F14-007) can raise a new export against `exportsGateway` the same
 * way this screen's own "New Export" card does — the gateway, not this
 * screen, owns the request/advance/download mechanics (mocks/gateway.ts).
 */

const SOURCE_VIEW_LABEL: Record<AnalyticsView, string> = {
  management: "Management Dashboard",
  engineering: "Engineering Dashboard",
  accounts: "Accounts Dashboard",
  citizen: "Citizen Dashboard",
  reports: "Operational & Financial Reports",
};

const FORMAT_LABEL: Record<ExportRecord["format"], string> = { pdf: "PDF", excel: "Excel" };
const FORMAT_ICON: Record<ExportRecord["format"], typeof FileText> = { pdf: FileText, excel: FileSpreadsheet };

type BadgeVariant = "outline" | "approve" | "create" | "destructive";
const STATUS_LABEL: Record<ExportRecord["status"], string> = {
  pending: "Pending",
  processing: "Generating…",
  completed: "Completed",
  failed: "Failed",
};
const STATUS_BADGE: Record<ExportRecord["status"], BadgeVariant> = {
  pending: "outline",
  processing: "approve",
  completed: "create",
  failed: "destructive",
};
const STATUS_ICON: Record<ExportRecord["status"], typeof Clock> = {
  pending: Clock,
  processing: Loader2,
  completed: CheckCircle2,
  failed: XCircle,
};

// Two-stage async job (pending → processing → completed/failed) — long enough
// to read as real generation, not a flash between click and outcome.
const ADVANCE_DELAY_MS = 1400;

/** Client-side stand-in for the generated file — no backend, no real renderer (CLAUDE.md: mock-only prototype). */
function triggerMockDownload(record: ExportRecord) {
  const isExcel = record.format === "excel";
  const content = isExcel
    ? [
        "Field,Value",
        `Export ID,${record.id}`,
        `Source,${record.sourceLabel}`,
        `Requested By,${record.requestedByLabel}`,
        `Generated At,${record.generatedAt ?? ""}`,
      ].join("\n")
    : `Mock BHMS Export\n\nExport ID: ${record.id}\nSource: ${record.sourceLabel}\nRequested by: ${record.requestedByLabel}\nGenerated at: ${record.generatedAt ?? ""}\n\n(Demo output — no real PDF renderer is wired up.)`;
  const blob = new Blob([content], { type: isExcel ? "text/csv" : "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${record.id}.${isExcel ? "csv" : "pdf"}`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportStatusHistory() {
  const { identity } = useIdentity();
  const badge = usePermission("14");
  const queryClient = useQueryClient();

  // Auditor sees every requester's history (F14-008 Security: "auditable
  // access"); everyone else sees only their own ("ownership isolation").
  const isAuditor = identity.kind === "auditor";
  const requesterId = identity.citizenId ?? identity.kind;
  const sourceView = AUTHORIZED_VIEW[identity.kind];
  const sourceLabel = SOURCE_VIEW_LABEL[sourceView];
  const activeFilter = loadFilterContext(identity);

  const [formatFilter, setFormatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [newFormat, setNewFormat] = useState<ExportRecord["format"]>("pdf");

  const advanceTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const timers = advanceTimers.current;
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, []);

  const { data: records, isLoading } = useQuery({
    queryKey: ["exports", isAuditor ? "all" : requesterId],
    queryFn: () => (isAuditor ? exportsGateway.list() : exportsGateway.listByRequester(requesterId)),
  });

  const advanceMutation = useMutation({
    mutationFn: (id: string) => exportsGateway.advance(id),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ["exports"] });
      advanceTimers.current.delete(record.id);
      if (record.status === "processing") {
        advanceTimers.current.set(
          record.id,
          setTimeout(() => advanceMutation.mutate(record.id), ADVANCE_DELAY_MS),
        );
      } else if (record.status === "completed") {
        toast.success(`Export ${record.id} is ready to download`);
      } else if (record.status === "failed") {
        toast.error(`Export ${record.id} failed to generate`);
      }
    },
  });

  const requestMutation = useMutation({
    mutationFn: (input: ExportRequestInput) => exportsGateway.request(input),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ["exports"] });
      toast.info(`Export ${record.id} requested — generating…`);
      advanceTimers.current.set(
        record.id,
        setTimeout(() => advanceMutation.mutate(record.id), ADVANCE_DELAY_MS),
      );
    },
    onError: () => toast.error("Could not start export — please try again"),
  });

  const downloadMutation = useMutation({
    mutationFn: (record: ExportRecord) => exportsGateway.recordDownload(record.id, requesterId),
    onSuccess: (record) => {
      queryClient.invalidateQueries({ queryKey: ["exports"] });
      triggerMockDownload(record);
    },
    onError: () => toast.error("Could not retrieve this export"),
  });

  const filtered = useMemo(
    () =>
      (records ?? []).filter(
        (r) =>
          (formatFilter === "all" || r.format === formatFilter) &&
          (statusFilter === "all" || r.status === statusFilter) &&
          (!isAuditor || sourceFilter === "all" || r.sourceView === sourceFilter),
      ),
    [records, formatFilter, statusFilter, sourceFilter, isAuditor],
  );

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No analytics access"
          description="Export status and history follows the same authorization as the Analytics module — your current role has no access."
        />
      </PageContainer>
    );
  }

  const filterChips: string[] = [];
  if (activeFilter.zone) filterChips.push(`Zone: ${activeFilter.zone}`);
  if (activeFilter.projectId) filterChips.push(`Project: ${activeFilter.projectId}`);
  if (activeFilter.dateRange) filterChips.push(`Period: ${activeFilter.dateRange.from} – ${activeFilter.dateRange.to}`);

  return (
    <PageContainer>
      <PageHeader
        title="Export Status & History"
        description="Request a PDF/Excel export of your authorized dashboard or report, track generation status, and review the export audit trail — F14-008."
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">New Export</CardTitle>
          <CardDescription>
            Generates from your authorized view with its current active filters — the same filter context F14-001
            saves for {sourceLabel}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Source:</span>
            <Badge variant="outline">{sourceLabel}</Badge>
            {filterChips.length > 0 ? (
              filterChips.map((chip) => (
                <Badge key={chip} variant="secondary">
                  {chip}
                </Badge>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">No additional filters applied</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Select value={newFormat} onValueChange={(v) => setNewFormat(v as ExportRecord["format"])}>
              <SelectTrigger className="w-[160px]" aria-label="Export format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="excel">Excel</SelectItem>
              </SelectContent>
            </Select>
            <Button
              onClick={() =>
                requestMutation.mutate({
                  requestedBy: requesterId,
                  requestedByLabel: identity.label,
                  sourceView,
                  sourceLabel,
                  format: newFormat,
                  filtersApplied: {
                    projectId: activeFilter.projectId,
                    zone: activeFilter.zone,
                    dateRange: activeFilter.dateRange,
                  },
                })
              }
              disabled={requestMutation.isPending}
            >
              {requestMutation.isPending ? "Requesting…" : `Generate ${FORMAT_LABEL[newFormat]} Export`}
            </Button>
          </div>
        </CardContent>
      </Card>

      <FilterBar
        filters={[
          {
            id: "format",
            label: "Format",
            value: formatFilter,
            onChange: setFormatFilter,
            options: [
              { value: "all", label: "All formats" },
              { value: "pdf", label: "PDF" },
              { value: "excel", label: "Excel" },
            ],
          },
          {
            id: "status",
            label: "Status",
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: "all", label: "All statuses" },
              { value: "pending", label: "Pending" },
              { value: "processing", label: "Generating" },
              { value: "completed", label: "Completed" },
              { value: "failed", label: "Failed" },
            ],
          },
          ...(isAuditor
            ? [
                {
                  id: "source",
                  label: "Source",
                  value: sourceFilter,
                  onChange: setSourceFilter,
                  options: [
                    { value: "all", label: "All sources" },
                    ...Object.entries(SOURCE_VIEW_LABEL).map(([value, label]) => ({ value, label })),
                  ],
                },
              ]
            : []),
        ]}
        onClearAll={() => {
          setFormatFilter("all");
          setStatusFilter("all");
          setSourceFilter("all");
        }}
      />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No exports yet"
          description="Generate your first export above — it will appear here with live status, then a download once it completes."
          className="py-16"
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Requested</TableHead>
                  <TableHead>Source</TableHead>
                  {isAuditor ? <TableHead>Requested By</TableHead> : null}
                  <TableHead>Format</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Retrieval</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((record) => {
                  const FormatIcon = FORMAT_ICON[record.format];
                  const StatusIcon = STATUS_ICON[record.status];
                  const lastDownload = record.downloadHistory.at(-1);
                  const isBusy = record.status === "pending" || record.status === "processing";
                  return (
                    <TableRow key={record.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {format(new Date(record.requestedAt), "d MMM yyyy, HH:mm")}
                      </TableCell>
                      <TableCell>{record.sourceLabel}</TableCell>
                      {isAuditor ? <TableCell>{record.requestedByLabel}</TableCell> : null}
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5">
                          <FormatIcon className="size-3.5 text-muted-foreground" />
                          {FORMAT_LABEL[record.format]}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_BADGE[record.status]}>
                          <StatusIcon className={record.status === "processing" ? "animate-spin" : undefined} />
                          {STATUS_LABEL[record.status]}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isBusy ? (
                          <span className="text-xs text-muted-foreground">Awaiting generation…</span>
                        ) : record.status === "completed" ? (
                          <div className="flex flex-col gap-0.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => downloadMutation.mutate(record)}
                              disabled={downloadMutation.isPending}
                            >
                              <Download className="size-3.5" />
                              Download
                            </Button>
                            {lastDownload ? (
                              <span className="text-xs text-muted-foreground">
                                Last retrieved {format(new Date(lastDownload.downloadedAt), "d MMM, HH:mm")}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <span className="max-w-xs text-xs text-destructive">{record.failureReason}</span>
                            {record.requestedBy === requesterId ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  requestMutation.mutate({
                                    requestedBy: record.requestedBy,
                                    requestedByLabel: record.requestedByLabel,
                                    sourceView: record.sourceView,
                                    sourceLabel: record.sourceLabel,
                                    format: record.format,
                                    filtersApplied: record.filtersApplied,
                                  })
                                }
                              >
                                Retry
                              </Button>
                            ) : null}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
