import { Fragment, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { AlertTriangle, Boxes, PackageCheck, RotateCcw, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { pendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { releaseCasesGateway, type ReleaseQueueRow } from "../mocks/gateway";

type RowStatus = "pending" | "released" | "exception";
type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const STATUS_LABEL: Record<RowStatus, string> = {
  pending: "Pending Release",
  released: "Released",
  exception: "Failed Handoff",
};

const STATUS_BADGE: Record<RowStatus, BadgeVariant> = {
  pending: "outline",
  released: "create",
  exception: "destructive",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending Release" },
  { value: "released", label: "Released" },
  { value: "exception", label: "Failed Handoff" },
];

function rowStatus(row: ReleaseQueueRow): RowStatus {
  return row.releaseCase?.status ?? "pending";
}

/**
 * F10-004 screen 7 — Inventory Release Queue: cancellation-to-inventory
 * transitions pending or completed, and failed-handoff exceptions. Coordinates
 * the post-cancellation release of a unit back to available inventory
 * (Module 04 handoff) and the citizen/internal notice event (Module 12
 * handoff) — screens.md notes this is a single List screen, so the
 * release/retry action and history live in an inline row expansion rather
 * than a separate detail screen.
 */
export function InventoryReleaseQueue() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("10");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const canAct = identity.kind === "housingEstateOfficer";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: queueRows, isLoading: loadingQueue } = useQuery({
    queryKey: ["releaseCases", "queue"],
    queryFn: releaseCasesGateway.listQueue,
    enabled: canView,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
    enabled: canView,
  });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list, enabled: canView });
  const { data: citizens } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list, enabled: canView });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["releaseCases"] });

  const releaseMutation = useMutation({
    mutationFn: (cancellationId: string) => releaseCasesGateway.release(cancellationId, identity.label),
    onSuccess: (result) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["units"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast[result.status === "released" ? "success" : "error"](
        result.status === "released" ? "Unit released to available inventory" : `Failed-handoff exception — ${result.exceptionReason}`,
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const retryMutation = useMutation({
    mutationFn: (releaseCaseId: string) => releaseCasesGateway.retry(releaseCaseId, identity.label),
    onSuccess: (result) => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["units"] });
      queryClient.invalidateQueries({ queryKey: ["bookings"] });
      toast[result.status === "released" ? "success" : "error"](
        result.status === "released" ? "Retry succeeded — unit released to available inventory" : `Retry failed — ${result.exceptionReason}`,
      );
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const rows = useMemo(() => {
    if (!queueRows || !units) return [];
    const citizenById = new Map((citizens ?? []).map((c) => [c.id, c]));
    return queueRows.map((row) => {
      const unit = row.booking ? units.find((u) => u.id === row.booking!.unitId) : undefined;
      const project = unit ? projects?.find((p) => p.id === unit.projectId) : undefined;
      const citizen = citizenById.get(row.request.citizenId);
      return {
        ...row,
        unitLabel: unit?.unitNo ?? row.booking?.unitId ?? "—",
        propertyLabel: `${unit?.unitNo ?? row.booking?.unitId ?? "—"}${project ? ` — ${project.name}` : ""}`,
        citizenName: citizen?.name ?? row.request.citizenId,
        ageDays: pendingAgeDays(row.releaseCase?.updatedAt ?? row.request.updatedAt),
      };
    });
  }, [queueRows, units, projects, citizens]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (status !== "all" && rowStatus(row) !== status) return false;
      if (query) {
        const haystack = [row.request.id, row.request.bookingId, row.unitLabel, row.propertyLabel, row.citizenName]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [rows, search, status]);

  const pendingCount = rows.filter((row) => rowStatus(row) === "pending").length;
  const exceptionCount = rows.filter((row) => rowStatus(row) === "exception").length;

  const filters: FilterDef[] = [{ id: "status", label: "Status", value: status, onChange: setStatus, options: STATUS_OPTIONS }];

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Inventory Release Queue not available"
          description="This identity has no inventory-release access to Module 10 — switch to the Housing/Estate Officer identity to view the queue."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingQueue || loadingUnits;

  if (isLoading || !queueRows || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const busy = releaseMutation.isPending || retryMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Inventory Release Queue"
        description="Cancellation-to-inventory transitions pending or completed, and failed-handoff exceptions — F10-004."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pending Release</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{pendingCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Failed-Handoff Exceptions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{exceptionCount}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by cancellation ref, booking, unit, project, or citizen"
          aria-label="Search inventory release queue"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setStatus("all");
          }}
        />
      </div>

      {filteredRows.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No release cases found"
          description="No approved cancellation matches the selected search and filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cancellation Ref</TableHead>
              <TableHead>Citizen</TableHead>
              <TableHead>Booking / Property</TableHead>
              <TableHead>Release Status</TableHead>
              <TableHead>Ageing</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => {
              const currentStatus = rowStatus(row);
              const isExpanded = expandedId === row.request.id;
              const timelineSteps: TimelineStep[] = [
                {
                  id: `${row.request.id}-approved`,
                  title: "Cancellation approved",
                  timestamp: format(new Date(row.request.updatedAt), "d MMM yyyy, h:mm a"),
                  status: "complete",
                },
                ...(row.releaseCase?.history ?? []).map((entry) => ({
                  id: entry.id,
                  title: entry.action,
                  description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
                  timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
                  status: "complete" as const,
                })),
              ];
              if (currentStatus !== "released") {
                timelineSteps.push({ id: `${row.request.id}-current`, title: STATUS_LABEL[currentStatus], status: "current" });
              }

              return (
                <Fragment key={row.request.id}>
                  <TableRow>
                    <TableCell className="font-medium">{row.request.id}</TableCell>
                    <TableCell>{row.citizenName}</TableCell>
                    <TableCell className="text-muted-foreground">{row.propertyLabel}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_BADGE[currentStatus]}>{STATUS_LABEL[currentStatus]}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1">
                        {currentStatus === "exception" ? <AlertTriangle className="size-3.5 text-destructive" /> : null}
                        {row.ageDays} {row.ageDays === 1 ? "day" : "days"}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => setExpandedId(isExpanded ? null : row.request.id)}>
                        {isExpanded ? "Close" : "View"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {isExpanded ? (
                    <TableRow>
                      <TableCell colSpan={6} className="bg-muted/30">
                        <div className="flex flex-col gap-4 py-2">
                          {currentStatus === "exception" ? (
                            <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                              <div>
                                <p className="text-sm font-medium">Failed-handoff exception</p>
                                <p className="text-sm text-muted-foreground">{row.releaseCase?.exceptionReason}</p>
                              </div>
                            </div>
                          ) : null}

                          {currentStatus === "released" ? (
                            <dl className="grid grid-cols-1 gap-y-2 text-sm sm:grid-cols-3">
                              <dt className="text-muted-foreground">Portal Refreshed</dt>
                              <dd className="font-medium sm:col-span-2">
                                {row.releaseCase?.portalRefreshedAt
                                  ? format(new Date(row.releaseCase.portalRefreshedAt), "d MMM yyyy, h:mm a")
                                  : "—"}
                              </dd>
                              <dt className="text-muted-foreground">Citizen Notified</dt>
                              <dd className="font-medium sm:col-span-2">
                                {row.releaseCase?.citizenNotifiedAt
                                  ? format(new Date(row.releaseCase.citizenNotifiedAt), "d MMM yyyy, h:mm a")
                                  : "—"}
                              </dd>
                              <dt className="text-muted-foreground">Internal Notice</dt>
                              <dd className="font-medium sm:col-span-2">
                                {row.releaseCase?.internalNotifiedAt
                                  ? format(new Date(row.releaseCase.internalNotifiedAt), "d MMM yyyy, h:mm a")
                                  : "—"}
                              </dd>
                            </dl>
                          ) : null}

                          <div>
                            <p className="mb-2 text-sm font-medium">Handoff Timeline</p>
                            <Timeline steps={timelineSteps} />
                          </div>

                          {canAct && currentStatus === "pending" ? (
                            <div className="flex border-t border-border pt-3">
                              <Button size="sm" disabled={busy} onClick={() => releaseMutation.mutate(row.request.id)}>
                                <PackageCheck className="size-4" />
                                Process Release
                              </Button>
                            </div>
                          ) : null}

                          {canAct && currentStatus === "exception" ? (
                            <div className="flex border-t border-border pt-3">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => retryMutation.mutate(row.releaseCase!.id)}
                              >
                                <RotateCcw className="size-4" />
                                Retry Handoff
                              </Button>
                            </div>
                          ) : null}

                          {!canAct && currentStatus !== "released" ? (
                            <p className="border-t border-border pt-3 text-sm text-muted-foreground">
                              Only the Housing/Estate Officer can process or retry an inventory release.
                            </p>
                          ) : null}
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
