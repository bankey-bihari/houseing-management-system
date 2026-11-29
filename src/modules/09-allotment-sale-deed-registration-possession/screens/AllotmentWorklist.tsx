import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { FileCheck2, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { formatRupees } from "@/shared/lib/format";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { allotmentGateway } from "../mocks/gateway";

/** F09-001 — Allotment-Eligible Worklist: confirmed bookings whose booking amount is fully settled and pending allotment-letter generation. */
export function AllotmentWorklist() {
  const permission = usePermission("09");
  const [search, setSearch] = useState("");

  const { data: rows, isLoading: loadingRows } = useQuery({
    queryKey: ["allotment", "eligible-worklist"],
    queryFn: allotmentGateway.listEligible,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const isLoading = loadingRows || loadingUnits;

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows ?? [];
    return (rows ?? []).filter((row) => {
      const unit = units?.find((u) => u.id === row.booking.unitId);
      const haystack = [row.booking.id, row.application?.applicant?.fullName, unit?.unitNo]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [rows, units, search]);

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Allotment, Sale Deed, Registration & Possession"
          description="Your current identity doesn't have access to the allotment worklist."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Allotment-Eligible Worklist"
        description="Fully-paid confirmed bookings awaiting allotment-letter generation — F09-001."
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by booking, applicant, or unit"
        aria-label="Search allotment worklist"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Nothing pending"
          description="No fully-paid booking is currently awaiting an allotment letter."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking No.</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Booking Date</TableHead>
              <TableHead>Amount Paid</TableHead>
              <TableHead>Payment Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map(({ booking, application, due }) => {
              const unit = units?.find((u) => u.id === booking.unitId);
              return (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">
                    <Link to={booking.id} className="hover:underline">
                      {booking.id}
                    </Link>
                  </TableCell>
                  <TableCell>{application?.applicant?.fullName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{unit?.unitNo ?? booking.unitId}</TableCell>
                  <TableCell>{format(new Date(booking.bookingDate), "d MMM yyyy")}</TableCell>
                  <TableCell className="font-tabular">{formatRupees(due.paidAmount)}</TableCell>
                  <TableCell>
                    <Badge variant="create">Fully Paid</Badge>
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
