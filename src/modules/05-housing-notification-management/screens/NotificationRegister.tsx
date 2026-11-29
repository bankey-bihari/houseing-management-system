import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye, Megaphone, Pencil, SlidersHorizontal } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { notificationsGateway } from "../mocks/gateway";
import type { Notification, NotificationStatus } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "view" | "destructive";

const STATUS_LABEL: Record<NotificationStatus, string> = {
  draft: "Draft",
  submitted: "Submitted",
  published: "Published",
  withdrawn: "Withdrawn",
};

const STATUS_BADGE: Record<NotificationStatus, BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  published: "view",
  withdrawn: "destructive",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "submitted", label: "Submitted" },
  { value: "published", label: "Published" },
  { value: "withdrawn", label: "Withdrawn" },
];

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function formatCurrency(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`;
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

/** F05-001 — Housing Notification Register: officer search/export of drafted, submitted, and published notifications. */
export function NotificationRegister() {
  const navigate = useNavigate();
  const { isApproverFor } = useIdentity();
  const badge = usePermission("05");
  const canEdit = badge === "F";
  const canManageChange = canEdit || isApproverFor("05");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [projectId, setProjectId] = useState("all");
  const [selected, setSelected] = useState<Notification | null>(null);

  const { data: notifications, isLoading: loadingNotifications } = useQuery({
    queryKey: ["notifications", "register"],
    queryFn: notificationsGateway.list,
  });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });

  const projectById = useMemo(() => new Map((projects ?? []).map((p) => [p.id, p])), [projects]);
  const unitById = useMemo(() => new Map((units ?? []).map((u) => [u.id, u])), [units]);

  const projectOptions = useMemo(
    () => [{ value: "all", label: "All projects" }, ...(projects ?? []).map((p) => ({ value: p.id, label: p.name }))],
    [projects],
  );

  const filteredNotifications = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (notifications ?? []).filter((n) => {
      if (status !== "all" && n.status !== status) return false;
      if (projectId !== "all" && n.projectId !== projectId) return false;
      if (query) {
        const haystack = [n.id, n.title, projectById.get(n.projectId)?.name].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [notifications, status, projectId, search, projectById]);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={Megaphone}
          title="Notification Register not available"
          description="This identity has no access to Module 05 — switch identities to view housing notifications."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingNotifications || loadingProjects || loadingUnits;

  const handleExport = () => {
    const header = ["Notification", "Title", "Project", "Units", "Status", "Opens", "Closes", "Booking Amount", "Last Updated"];
    const rows = filteredNotifications.map((n) => [
      n.id,
      n.title,
      projectById.get(n.projectId)?.name ?? n.projectId,
      String(n.unitIds.length),
      STATUS_LABEL[n.status],
      formatDate(n.bookingWindow.opensAt),
      formatDate(n.bookingWindow.closesAt),
      formatCurrency(n.bookingAmount),
      formatDate(n.updatedAt),
    ]);
    downloadCsv(`housing-notification-register-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Notification Register"
        description="Search, view, and export drafted, submitted, and published housing notifications — F05-001."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleExport} disabled={isLoading || filteredNotifications.length === 0}>
              <Download aria-hidden />
              Export CSV
            </Button>
            {canEdit ? <Button onClick={() => navigate("new")}>New Notification</Button> : null}
          </div>
        }
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by notification, title, or project"
          aria-label="Search notifications"
        />
        <FilterBar
          filters={[
            { id: "status", label: "Status", value: status, onChange: setStatus, options: STATUS_OPTIONS },
            { id: "project", label: "Project", value: projectId, onChange: setProjectId, options: projectOptions },
          ] satisfies FilterDef[]}
          onClearAll={() => {
            setSearch("");
            setStatus("all");
            setProjectId("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredNotifications.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="No notifications found"
          description="No housing notifications match the selected search and filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Notification</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Units</TableHead>
              <TableHead>Booking Window</TableHead>
              <TableHead>Booking Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredNotifications.map((n) => (
              <TableRow key={n.id}>
                <TableCell>
                  <div className="font-medium">{n.title}</div>
                  <div className="text-sm text-muted-foreground">{n.id}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">{projectById.get(n.projectId)?.name ?? n.projectId}</TableCell>
                <TableCell>{n.unitIds.length}</TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">
                  {formatDate(n.bookingWindow.opensAt)} – {formatDate(n.bookingWindow.closesAt)}
                </TableCell>
                <TableCell>{formatCurrency(n.bookingAmount)}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE[n.status]}>{STATUS_LABEL[n.status]}</Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setSelected(n)}>
                      <Eye className="size-4" />
                      View
                    </Button>
                    {canEdit && n.status === "draft" ? (
                      <Button variant="ghost" size="sm" onClick={() => navigate(`${n.id}/edit`)}>
                        <Pencil className="size-4" />
                        Edit
                      </Button>
                    ) : null}
                    {canManageChange && n.status === "published" ? (
                      <Button variant="ghost" size="sm" onClick={() => navigate(`${n.id}/extend`)}>
                        <SlidersHorizontal className="size-4" />
                        Extend/Modify/Withdraw
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{selected.title}</DialogTitle>
                <DialogDescription>
                  {selected.id} — {projectById.get(selected.projectId)?.name ?? selected.projectId}
                </DialogDescription>
              </DialogHeader>

              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Status</dt>
                  <dd>
                    <Badge variant={STATUS_BADGE[selected.status]}>{STATUS_LABEL[selected.status]}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Booking Window</dt>
                  <dd className="font-medium">
                    {formatDate(selected.bookingWindow.opensAt)} – {formatDate(selected.bookingWindow.closesAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Booking Amount</dt>
                  <dd className="font-medium">{formatCurrency(selected.bookingAmount)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Units Covered</dt>
                  <dd className="font-medium">
                    {selected.unitIds.map((id) => unitById.get(id)?.unitNo ?? id).join(", ")}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Price Summary</dt>
                  <dd className="font-medium">{selected.priceSummary}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Required Documents</dt>
                  <dd className="font-medium">{selected.requiredDocuments.join(", ")}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Payment Schedule</dt>
                  <dd className="font-medium">{selected.paymentSchedule}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Cancellation / Refund Policy</dt>
                  <dd className="font-medium">{selected.cancellationRefundPolicy}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Terms & Conditions</dt>
                  <dd className="font-medium">{selected.termsAndConditions}</dd>
                </div>
              </dl>

              <div>
                <p className="mb-2 text-xs text-muted-foreground">Workflow History</p>
                {selected.history.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No workflow actions recorded yet.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {selected.history.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <span>
                          {entry.action} — <span className="text-muted-foreground">{entry.actor}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">{formatDate(entry.at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
