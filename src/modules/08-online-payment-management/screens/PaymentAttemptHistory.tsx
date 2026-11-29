import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, differenceInMinutes } from "date-fns";
import { AlertTriangle, History, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import type { PaymentAttempt, PaymentDue } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { formatRupees } from "@/shared/lib/format";
import { attemptsGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "create" | "destructive";

// A checkout's mock resolution normally lands within ~2s (see Checkout.tsx's
// MOCK_GATEWAY_DELAY_MS) — anything still "pending" well past that means the
// citizen navigated away or reloaded mid-checkout, stranding the callback.
const STALE_PENDING_MINUTES = 5;

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

const METHOD_LABEL: Record<PaymentAttempt["method"], string> = {
  full: "Full Payment",
  half: "Half Payment",
  "bank-loan": "Bank Loan",
};

const STATUS_LABEL: Record<PaymentAttempt["status"], string> = {
  pending: "Processing",
  success: "Success",
  failed: "Failed",
};

const STATUS_BADGE: Record<PaymentAttempt["status"], BadgeVariant> = {
  pending: "outline",
  success: "create",
  failed: "destructive",
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "attention", label: "Needs attention" },
  { value: "pending", label: "Pending" },
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
];

function isStalePending(attempt: PaymentAttempt): boolean {
  return attempt.status === "pending" && differenceInMinutes(new Date(), new Date(attempt.initiatedAt)) >= STALE_PENDING_MINUTES;
}

/** F08-002's own retry guidance is citizen-facing (Checkout's Retry button); this is what Accounts sees for the same row. */
function guidanceFor(attempt: PaymentAttempt): string {
  if (attempt.status === "failed") {
    return "Gateway declined — no amount was deducted. The citizen can retry from My Payments.";
  }
  if (isStalePending(attempt)) {
    return "Still pending well past the usual callback window — likely an interrupted checkout. Treat as failed; advise the citizen to retry.";
  }
  if (attempt.status === "pending") {
    return "Awaiting gateway confirmation.";
  }
  return "—";
}

/** F08-002 — Payment Attempt History (officer): the full attempt log across every booking, with a pending/failed exception view and retry guidance. */
export function PaymentAttemptHistory() {
  const permission = usePermission("08");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");

  const { data: rows, isLoading } = useQuery({
    queryKey: ["paymentAttempts", "history"],
    queryFn: attemptsGateway.list,
  });

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (rows ?? []).filter((row) => {
      if (status === "attention" && !(row.attempt.status === "failed" || isStalePending(row.attempt))) return false;
      if (status !== "all" && status !== "attention" && row.attempt.status !== status) return false;
      if (query) {
        const haystack = [row.booking?.id, row.application?.applicant?.fullName, row.attempt.gatewayRef, row.attempt.id]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [rows, search, status]);

  const exceptionCount = (rows ?? []).filter((row) => row.attempt.status === "failed" || isStalePending(row.attempt)).length;

  const filters: FilterDef[] = [{ id: "status", label: "Status", value: status, onChange: setStatus, options: STATUS_OPTIONS }];

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Online Payment Management"
          description="Your current identity doesn't have access to the payment attempt history."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Payment Attempt History"
        description="Every online payment attempt, its status, and retry guidance for pending/failed exceptions — F08-002."
      />

      {exceptionCount > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertTitle>{exceptionCount} attempt{exceptionCount === 1 ? "" : "s"} need attention</AlertTitle>
          <AlertDescription>
            Failed or stuck-pending attempts are flagged below with guidance — filter by "Needs attention" to review
            them together.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by booking, applicant, or gateway reference"
          aria-label="Search payment attempts"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setStatus("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={History}
          title="No payment attempts found"
          description="No attempt matches the selected search and filters."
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
              <TableHead>Method</TableHead>
              <TableHead>Gateway Ref</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Guidance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map(({ attempt, due, booking, application }) => (
              <TableRow key={attempt.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {format(new Date(attempt.initiatedAt), "d MMM yyyy, h:mm a")}
                </TableCell>
                <TableCell className="font-medium">{booking?.id ?? "—"}</TableCell>
                <TableCell>{application?.applicant?.fullName ?? "—"}</TableCell>
                <TableCell>{due ? HEAD_LABEL[due.head] : "—"}</TableCell>
                <TableCell className="font-tabular">{formatRupees(attempt.amount)}</TableCell>
                <TableCell className="text-muted-foreground">{METHOD_LABEL[attempt.method]}</TableCell>
                <TableCell className="text-muted-foreground">{attempt.gatewayRef ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE[attempt.status]}>{STATUS_LABEL[attempt.status]}</Badge>
                </TableCell>
                <TableCell className="max-w-xs text-sm text-muted-foreground">{guidanceFor(attempt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
