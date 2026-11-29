import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { EmptyState } from "@/shared/components/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { BookingContentionEvent } from "@/domain/types";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { contentionGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive" | "view";

const OUTCOME_LABEL: Record<BookingContentionEvent["outcome"], string> = {
  booked: "Booked",
  unavailable: "Unavailable",
  "duplicate-payment-exception": "Duplicate Payment Exception",
};

const OUTCOME_BADGE: Record<BookingContentionEvent["outcome"], BadgeVariant> = {
  booked: "create",
  unavailable: "outline",
  "duplicate-payment-exception": "destructive",
};

/** F07-005 — Booking Contention / Exception Resolution: concurrent booking-attempt outcomes and the duplicate-payment/booking exceptions among them. */
export function ContentionResolution() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const { data: rows, isLoading: loadingEvents } = useQuery({
    queryKey: ["bookingContentionEvents"],
    queryFn: contentionGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });

  const resolveMutation = useMutation({
    mutationFn: (eventId: string) => contentionGateway.resolve(eventId, identity.label),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bookingContentionEvents"] });
      toast.success("Exception resolved");
    },
  });

  const isLoading = loadingEvents || loadingUnits;

  return (
    <PageContainer>
      <PageHeader
        title="Booking Contention / Exception Resolution"
        description="Concurrent booking-attempt outcomes and duplicate payment/booking exceptions — F07-005."
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !rows || rows.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No contention events"
          description="No concurrent booking attempts have been recorded yet."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Attempted</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead>Resolution</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ event, application }) => {
              const unit = units?.find((u) => u.id === event.unitId);
              const isException = event.outcome === "duplicate-payment-exception";
              const isUnresolved = isException && event.resolution?.status !== "resolved";

              return (
                <TableRow key={event.id}>
                  <TableCell className="font-medium">{unit?.unitNo ?? event.unitId}</TableCell>
                  <TableCell>{application?.applicant?.fullName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(event.attemptedAt), "d MMM yyyy, h:mm a")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={OUTCOME_BADGE[event.outcome]}>{OUTCOME_LABEL[event.outcome]}</Badge>
                  </TableCell>
                  <TableCell>
                    {!isException ? (
                      <span className="text-muted-foreground">—</span>
                    ) : isUnresolved ? (
                      <Badge variant="destructive">Unresolved</Badge>
                    ) : (
                      <div className="flex flex-col">
                        <Badge variant="view" className="w-fit">
                          Resolved
                        </Badge>
                        <span className="mt-1 text-xs text-muted-foreground">
                          {event.resolution?.resolvedBy}
                          {event.resolution?.resolvedAt
                            ? ` · ${format(new Date(event.resolution.resolvedAt), "d MMM yyyy")}`
                            : null}
                        </span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {isUnresolved ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={resolveMutation.isPending}
                        onClick={() => resolveMutation.mutate(event.id)}
                      >
                        Resolve
                      </Button>
                    ) : null}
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
