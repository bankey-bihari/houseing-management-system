import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { BookMarked } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { EmptyState } from "@/shared/components/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { balanceDueDate } from "@/domain/calculations";
import type { Booking } from "@/domain/types";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { bookingsGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const STATUS_LABEL: Record<Booking["status"], string> = {
  "pending-payment": "Payment Pending",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
};

const STATUS_BADGE: Record<Booking["status"], BadgeVariant> = {
  "pending-payment": "approve",
  confirmed: "create",
  cancelled: "destructive",
};

/** F07-004 — Booking Register: every confirmed first-come booking, its applicant/unit, and balance due date. */
export function BookingRegister() {
  const { data: rows, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "register"],
    queryFn: bookingsGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });

  const isLoading = loadingBookings || loadingUnits;

  return (
    <PageContainer>
      <PageHeader title="Booking Register" description="Every confirmed first-come booking — F07-004." />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !rows || rows.length === 0 ? (
        <EmptyState
          icon={BookMarked}
          title="No bookings yet"
          description="Confirmed bookings will appear here once a citizen completes booking payment."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking No.</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Booking Date</TableHead>
              <TableHead>Balance Due Date</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ booking, application }) => {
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
                  <TableCell>{format(balanceDueDate(booking), "d MMM yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[booking.status]}>{STATUS_LABEL[booking.status]}</Badge>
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
