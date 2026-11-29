import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, differenceInCalendarDays } from "date-fns";
import { Receipt, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { outstandingBalance } from "@/domain/calculations";
import type { PaymentDue } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { formatRupees } from "@/shared/lib/format";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { duesGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create";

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

const DUE_STATUS_BADGE: Record<PaymentDue["status"], BadgeVariant> = {
  pending: "outline",
  partial: "approve",
  settled: "create",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "partial", label: "Partial" },
  { value: "settled", label: "Settled" },
];

const HEAD_OPTIONS = [
  { value: "all", label: "All heads" },
  ...(Object.keys(HEAD_LABEL) as PaymentDue["head"][]).map((value) => ({ value, label: HEAD_LABEL[value] })),
];

/** A booking's overall ledger position, derived from its heads — never a stored field (docs/08-DATA-MODEL-OVERVIEW.md §4). */
function overallStatus(totalPaid: number, totalOutstanding: number): PaymentDue["status"] {
  if (totalOutstanding <= 0) return "settled";
  if (totalPaid > 0) return "partial";
  return "pending";
}

/** F08-001 — Payment Dues Ledger & Heads: every booking's payment-head schedule, total/paid/balance position, and due dates. */
export function PaymentDuesLedger() {
  const permission = usePermission("08");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [head, setHead] = useState("all");

  const { data: rows, isLoading: loadingLedger } = useQuery({
    queryKey: ["paymentDues", "ledger"],
    queryFn: duesGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const isLoading = loadingLedger || loadingUnits;

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (rows ?? [])
      .map((row) => ({ ...row, dues: head === "all" ? row.dues : row.dues.filter((due) => due.head === head) }))
      .filter((row) => {
        if (head !== "all" && row.dues.length === 0) return false;
        if (status !== "all" && overallStatus(row.totalPaid, row.totalOutstanding) !== status) return false;
        if (query) {
          const unit = units?.find((u) => u.id === row.booking.unitId);
          const haystack = [row.booking.id, row.application?.applicant?.fullName, unit?.unitNo]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      });
  }, [rows, units, search, status, head]);

  const filters: FilterDef[] = [
    { id: "status", label: "Status", value: status, onChange: setStatus, options: STATUS_OPTIONS },
    { id: "head", label: "Payment Head", value: head, onChange: setHead, options: HEAD_OPTIONS },
  ];

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Online Payment Management"
          description="Your current identity doesn't have access to the payment dues ledger."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Payment Dues Ledger"
        description="Per-booking payment-head schedule, total/paid/balance position, and due dates — F08-001."
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by booking, applicant, or unit"
          aria-label="Search payment dues ledger"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setStatus("all");
            setHead("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No payment dues found"
          description="No booking matches the selected search and filters."
        />
      ) : (
        <div className="flex flex-col gap-4">
          {filteredRows.map((row) => {
            const unit = units?.find((u) => u.id === row.booking.unitId);
            const bookingStatus = overallStatus(row.totalPaid, row.totalOutstanding);

            return (
              <Card key={row.booking.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <CardTitle className="text-base">Booking {row.booking.id}</CardTitle>
                      <p className="text-sm text-muted-foreground">
                        {row.application?.applicant?.fullName ?? "—"} · Unit {unit?.unitNo ?? row.booking.unitId}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right text-sm">
                        <p className="text-muted-foreground">Total / Paid / Balance</p>
                        <p className="font-tabular font-medium">
                          {formatRupees(row.totalPayable)} / {formatRupees(row.totalPaid)} /{" "}
                          {formatRupees(row.totalOutstanding)}
                        </p>
                      </div>
                      <Badge variant={DUE_STATUS_BADGE[bookingStatus]}>{DUE_STATUS_LABEL[bookingStatus]}</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {row.dues.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No payment heads raised for this booking yet.</p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Payment Head</TableHead>
                          <TableHead>Total Payable</TableHead>
                          <TableHead>Paid</TableHead>
                          <TableHead>Balance</TableHead>
                          <TableHead>Due Date</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {row.dues.map((due) => {
                          const balance = outstandingBalance(due);
                          const overdueDays = differenceInCalendarDays(new Date(), new Date(due.dueDate));
                          const isOverdue = due.status !== "settled" && overdueDays > 0;

                          return (
                            <TableRow key={due.id}>
                              <TableCell className="font-medium">{HEAD_LABEL[due.head]}</TableCell>
                              <TableCell className="font-tabular">{formatRupees(due.totalPayable)}</TableCell>
                              <TableCell className="font-tabular">{formatRupees(due.paidAmount)}</TableCell>
                              <TableCell className="font-tabular">{balance > 0 ? formatRupees(balance) : "—"}</TableCell>
                              <TableCell>
                                {format(new Date(due.dueDate), "d MMM yyyy")}
                                {isOverdue ? (
                                  <span className="ml-2 text-xs text-destructive">Overdue {overdueDays}d</span>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <Badge variant={DUE_STATUS_BADGE[due.status]}>{DUE_STATUS_LABEL[due.status]}</Badge>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
