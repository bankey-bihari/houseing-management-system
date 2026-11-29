import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Download, Scale } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import type { PaymentDue, ReconciliationDisposition } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Separator } from "@/shared/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatRupees } from "@/shared/lib/format";
import { reconciliationGateway, type ReconciliationMatchStatus, type ReconciliationRow } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive" | "view";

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

const MATCH_STATUS_BADGE: Record<ReconciliationMatchStatus, BadgeVariant> = {
  matched: "create",
  unmatched: "destructive",
  duplicate: "approve",
  pending: "outline",
};

const DISPOSITION_STATUS_LABEL: Record<ReconciliationDisposition["status"], string> = {
  open: "Open",
  monitoring: "Monitoring",
  resolved: "Resolved",
};

const DISPOSITION_STATUS_BADGE: Record<ReconciliationDisposition["status"], BadgeVariant> = {
  open: "destructive",
  monitoring: "approve",
  resolved: "view",
};

const PERIOD_OPTIONS = [
  { value: "all", label: "All time" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
];
const PERIOD_DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };

const MATCH_STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "matched", label: "Matched" },
  { value: "unmatched", label: "Unmatched" },
  { value: "duplicate", label: "Duplicate" },
  { value: "pending", label: "Pending" },
];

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

/** F08-005 — Accounts Reconciliation Views: settlement-period summary, matched/unmatched/duplicate/pending exceptions, drill-down, and export. */
export function ReconciliationView() {
  const permission = usePermission("08");
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("30d");
  const [matchStatus, setMatchStatus] = useState("all");
  const [selected, setSelected] = useState<ReconciliationRow | null>(null);
  const [dispStatus, setDispStatus] = useState<ReconciliationDisposition["status"]>("open");
  const [dispOwner, setDispOwner] = useState("");
  const [dispNotes, setDispNotes] = useState("");

  const { data: rows, isLoading } = useQuery({
    queryKey: ["reconciliation", "list"],
    queryFn: reconciliationGateway.list,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      reconciliationGateway.setDisposition(
        selected!.attempt.id,
        { status: dispStatus, owner: dispOwner.trim() || undefined, notes: dispNotes.trim() },
        identity.label,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reconciliation"] });
      toast.success("Disposition saved");
      setSelected(null);
    },
  });

  const periodRows = useMemo(
    () => (rows ?? []).filter((row) => isWithinPeriod(row.attempt.initiatedAt, period)),
    [rows, period],
  );

  const summary = useMemo(() => {
    const base: Record<ReconciliationMatchStatus, { count: number; amount: number }> = {
      matched: { count: 0, amount: 0 },
      unmatched: { count: 0, amount: 0 },
      duplicate: { count: 0, amount: 0 },
      pending: { count: 0, amount: 0 },
    };
    for (const row of periodRows) {
      base[row.matchStatus].count += 1;
      base[row.matchStatus].amount += row.attempt.amount;
    }
    return base;
  }, [periodRows]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return periodRows.filter((row) => {
      if (matchStatus !== "all" && row.matchStatus !== matchStatus) return false;
      if (query) {
        const haystack = [row.booking?.id, row.application?.applicant?.fullName, row.attempt.gatewayRef, row.attempt.id]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [periodRows, search, matchStatus]);

  function openRow(row: ReconciliationRow) {
    setSelected(row);
    setDispStatus(row.disposition?.status ?? "open");
    setDispOwner(row.disposition?.owner ?? "");
    setDispNotes(row.disposition?.notes ?? "");
  }

  function handleExport() {
    const header = [
      "Date",
      "Booking",
      "Applicant",
      "Payment Head",
      "Amount",
      "Gateway Ref",
      "Match Status",
      "Ledger Posted",
      "Variance",
      "Disposition",
      "Owner",
      "Notes",
    ];
    const csvRows = filteredRows.map((row) => [
      format(new Date(row.attempt.initiatedAt), "d MMM yyyy, h:mm a"),
      row.booking?.id ?? "",
      row.application?.applicant?.fullName ?? "",
      row.due ? HEAD_LABEL[row.due.head] : "",
      String(row.attempt.amount),
      row.attempt.gatewayRef ?? "",
      MATCH_STATUS_LABEL[row.matchStatus],
      String(row.ledgerPosted),
      String(row.variance),
      row.disposition ? DISPOSITION_STATUS_LABEL[row.disposition.status] : "",
      row.disposition?.owner ?? "",
      row.disposition?.notes ?? "",
    ]);
    downloadCsv(`reconciliation-register-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...csvRows]);
  }

  const filters: FilterDef[] = [
    { id: "period", label: "Period", value: period, onChange: setPeriod, options: PERIOD_OPTIONS, clearValue: "30d" },
    { id: "matchStatus", label: "Match Status", value: matchStatus, onChange: setMatchStatus, options: MATCH_STATUS_OPTIONS },
  ];

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={Scale}
          title="No access to Online Payment Management"
          description="Your current identity doesn't have access to accounts reconciliation."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Accounts Reconciliation"
        description="Settlement-period summary, matched/unmatched/duplicate/pending exceptions, drill-down, and export — F08-005."
        actions={
          <Button variant="outline" onClick={handleExport} disabled={isLoading || filteredRows.length === 0}>
            <Download aria-hidden />
            Export CSV
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(MATCH_STATUS_LABEL) as ReconciliationMatchStatus[]).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setMatchStatus((current) => (current === status ? "all" : status))}
              className={
                "rounded-lg border p-4 text-left transition-colors " +
                (matchStatus === status ? "border-primary bg-accent" : "border-border hover:bg-accent/50")
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">{MATCH_STATUS_LABEL[status]}</span>
                <Badge variant={MATCH_STATUS_BADGE[status]}>{summary[status].count}</Badge>
              </div>
              <p className="mt-1 font-tabular text-lg font-semibold">{formatRupees(summary[status].amount)}</p>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by booking, applicant, or gateway reference"
          aria-label="Search reconciliation register"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setPeriod("30d");
            setMatchStatus("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No payment attempts found"
          description="No attempt matches the selected period, search, and filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Booking</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Payment Head</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Match Status</TableHead>
              <TableHead>Variance</TableHead>
              <TableHead>Disposition</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => (
              <TableRow key={row.attempt.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {format(new Date(row.attempt.initiatedAt), "d MMM yyyy, h:mm a")}
                </TableCell>
                <TableCell className="font-medium">{row.booking?.id ?? "—"}</TableCell>
                <TableCell>{row.application?.applicant?.fullName ?? "—"}</TableCell>
                <TableCell>{row.due ? HEAD_LABEL[row.due.head] : "—"}</TableCell>
                <TableCell className="font-tabular">{formatRupees(row.attempt.amount)}</TableCell>
                <TableCell>
                  <Badge variant={MATCH_STATUS_BADGE[row.matchStatus]}>{MATCH_STATUS_LABEL[row.matchStatus]}</Badge>
                </TableCell>
                <TableCell className={row.variance !== 0 ? "font-tabular text-destructive" : "font-tabular text-muted-foreground"}>
                  {row.variance !== 0 ? formatRupees(Math.abs(row.variance)) : "—"}
                </TableCell>
                <TableCell>
                  {row.matchStatus === "matched" ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : row.disposition ? (
                    <Badge variant={DISPOSITION_STATUS_BADGE[row.disposition.status]}>
                      {DISPOSITION_STATUS_LABEL[row.disposition.status]}
                    </Badge>
                  ) : (
                    <Badge variant="destructive">Unresolved</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => openRow(row)}>
                    View
                  </Button>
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
                <DialogTitle>Payment Attempt {selected.attempt.id}</DialogTitle>
                <DialogDescription>Attempt, ledger, and settlement evidence for this reconciliation row.</DialogDescription>
              </DialogHeader>

              <Card>
                <CardContent className="flex flex-col gap-2 py-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Booking</span>
                    <span className="font-medium">{selected.booking?.id ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Applicant</span>
                    <span className="font-medium">{selected.application?.applicant?.fullName ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Payment Head</span>
                    <span className="font-medium">{selected.due ? HEAD_LABEL[selected.due.head] : "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Gateway Reference</span>
                    <span className="font-medium">{selected.attempt.gatewayRef ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Initiated</span>
                    <span className="font-medium">{format(new Date(selected.attempt.initiatedAt), "d MMM yyyy, h:mm a")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Settled</span>
                    <span className="font-medium">
                      {selected.attempt.settledAt ? format(new Date(selected.attempt.settledAt), "d MMM yyyy, h:mm a") : "—"}
                    </span>
                  </div>
                  <Separator className="my-1" />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Attempt Amount</span>
                    <span className="font-tabular font-medium">{formatRupees(selected.attempt.amount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Ledger Posted</span>
                    <span className="font-tabular font-medium">{formatRupees(selected.ledgerPosted)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Variance</span>
                    <span className={"font-tabular font-medium " + (selected.variance !== 0 ? "text-destructive" : "")}>
                      {selected.variance !== 0 ? formatRupees(Math.abs(selected.variance)) : "None"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {selected.matchStatus === "matched" ? (
                <p className="text-sm text-muted-foreground">
                  This attempt reconciles cleanly — no exception disposition is needed.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label>Status</Label>
                      <Select value={dispStatus} onValueChange={(v) => setDispStatus(v as ReconciliationDisposition["status"])}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="monitoring">Monitoring</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="disp-owner">Owner</Label>
                      <Input
                        id="disp-owner"
                        placeholder="e.g. Accounts Officer"
                        value={dispOwner}
                        onChange={(e) => setDispOwner(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="disp-notes">Resolution Notes</Label>
                    <Textarea
                      id="disp-notes"
                      rows={3}
                      placeholder="What was found, and what's being done about it"
                      value={dispNotes}
                      onChange={(e) => setDispNotes(e.target.value)}
                    />
                  </div>
                  {selected.disposition ? (
                    <p className="text-xs text-muted-foreground">
                      Last updated by {selected.disposition.updatedBy} on{" "}
                      {format(new Date(selected.disposition.updatedAt), "d MMM yyyy, h:mm a")}
                    </p>
                  ) : null}
                </div>
              )}

              <DialogFooter>
                <Button variant="outline" onClick={() => setSelected(null)}>
                  Close
                </Button>
                {selected.matchStatus !== "matched" ? (
                  <Button
                    disabled={(dispStatus === "resolved" && !dispNotes.trim()) || saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    Save Disposition
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
