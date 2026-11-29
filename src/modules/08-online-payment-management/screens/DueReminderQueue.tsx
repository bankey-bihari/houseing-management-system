import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertTriangle, BellRing, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import type { PaymentDue, PaymentReminderEvent } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { formatRupees } from "@/shared/lib/format";
import { reminderGateway, type ReminderQueueRow } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

const EVENT_STATUS_LABEL: Record<PaymentReminderEvent["status"], string> = {
  sent: "Sent",
  failed: "Failed",
  suppressed: "Suppressed",
};

const EVENT_STATUS_BADGE: Record<PaymentReminderEvent["status"], BadgeVariant> = {
  sent: "create",
  failed: "destructive",
  suppressed: "outline",
};

const ELIGIBILITY_OPTIONS = [
  { value: "all", label: "All dues" },
  { value: "eligible", label: "Eligible now" },
  { value: "sent", label: "Already sent for stage" },
  { value: "not-due", label: "Not yet in a window" },
];

function eligibilityKey(row: ReminderQueueRow): "eligible" | "sent" | "not-due" {
  if (!row.stage) return "not-due";
  return row.eligible ? "eligible" : "sent";
}

function daysLabel(daysToDue: number): string {
  if (daysToDue > 0) return `${daysToDue} day${daysToDue === 1 ? "" : "s"} to due`;
  if (daysToDue === 0) return "Due today";
  return `${-daysToDue} day${daysToDue === -1 ? "" : "s"} overdue`;
}

/** F08-004 — Payment Due Reminder Queue: upcoming/overdue open dues against configured reminder windows, eligibility flag, and suppressed/failed-event review. */
export function DueReminderQueue() {
  const permission = usePermission("08");
  const [search, setSearch] = useState("");
  const [eligibility, setEligibility] = useState("all");

  const { data: rows, isLoading } = useQuery({
    queryKey: ["paymentReminders", "queue"],
    queryFn: reminderGateway.listQueue,
  });

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (rows ?? []).filter((row) => {
      if (eligibility !== "all" && eligibilityKey(row) !== eligibility) return false;
      if (query) {
        const haystack = [row.booking?.id, row.application?.applicant?.fullName, HEAD_LABEL[row.due.head]]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [rows, search, eligibility]);

  const exceptionEvents = useMemo(
    () =>
      (rows ?? [])
        .flatMap((row) => row.events.map((event) => ({ event, due: row.due, booking: row.booking })))
        .filter((entry) => entry.event.status !== "sent")
        .sort((a, b) => b.event.triggeredAt.localeCompare(a.event.triggeredAt)),
    [rows],
  );

  const filters: FilterDef[] = [
    { id: "eligibility", label: "Eligibility", value: eligibility, onChange: setEligibility, options: ELIGIBILITY_OPTIONS },
  ];

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Online Payment Management"
          description="Your current identity doesn't have access to the due reminder queue."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Payment Due Reminder Queue"
        description="Upcoming/overdue open dues against reminder windows, eligibility, and delivery exceptions — F08-004."
      />

      <div className="flex flex-col gap-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder="Search by booking, applicant, or payment head"
          aria-label="Search due reminder queue"
        />
        <FilterBar
          filters={filters}
          onClearAll={() => {
            setSearch("");
            setEligibility("all");
          }}
        />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={BellRing}
          title="No open dues found"
          description="No due matches the selected search and filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Payment Head</TableHead>
              <TableHead>Outstanding</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Ageing</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Eligibility</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((row) => {
              const key = eligibilityKey(row);
              return (
                <TableRow key={row.due.id}>
                  <TableCell className="font-medium">{row.booking?.id ?? "—"}</TableCell>
                  <TableCell>{row.application?.applicant?.fullName ?? "—"}</TableCell>
                  <TableCell>{HEAD_LABEL[row.due.head]}</TableCell>
                  <TableCell className="font-tabular">{formatRupees(row.due.totalPayable - row.due.paidAmount)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {format(new Date(row.due.dueDate), "d MMM yyyy")}
                  </TableCell>
                  <TableCell className={row.daysToDue < 0 ? "text-destructive" : "text-muted-foreground"}>
                    {daysLabel(row.daysToDue)}
                  </TableCell>
                  <TableCell>{row.stage?.label ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={key === "eligible" ? (row.daysToDue < 0 ? "destructive" : "approve") : "outline"}>
                      {key === "eligible" ? "Eligible now" : key === "sent" ? "Already sent" : "Not yet in window"}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <AlertTriangle aria-hidden className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold">Suppressed / Failed Reminder Events</h2>
        </div>
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : exceptionEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No suppressed or failed reminder events to review.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Triggered</TableHead>
                <TableHead>Booking</TableHead>
                <TableHead>Payment Head</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Outcome</TableHead>
                <TableHead>Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {exceptionEvents.map(({ event, due, booking }) => (
                <TableRow key={event.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {format(new Date(event.triggeredAt), "d MMM yyyy, h:mm a")}
                  </TableCell>
                  <TableCell className="font-medium">{booking?.id ?? "—"}</TableCell>
                  <TableCell>{HEAD_LABEL[due.head]}</TableCell>
                  <TableCell>{event.stage}</TableCell>
                  <TableCell>
                    <Badge variant={EVENT_STATUS_BADGE[event.status]}>{EVENT_STATUS_LABEL[event.status]}</Badge>
                  </TableCell>
                  <TableCell className="max-w-sm text-sm text-muted-foreground">{event.reason ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </PageContainer>
  );
}
