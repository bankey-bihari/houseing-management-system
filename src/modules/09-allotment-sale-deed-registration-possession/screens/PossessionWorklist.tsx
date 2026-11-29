import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { KeyRound, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { possessionAgeingDays } from "@/domain/calculations";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { possessionGateway } from "../mocks/gateway";

/** F09-004 — Possession Worklist: registration-completed cases awaiting possession readiness review, letter issue, and handover. */
export function PossessionWorklist() {
  const permission = usePermission("09");
  const [search, setSearch] = useState("");

  const { data: rows, isLoading: loadingRows } = useQuery({
    queryKey: ["possession", "pending-worklist"],
    queryFn: possessionGateway.listEligible,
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
          description="Your current identity doesn't have access to the possession worklist."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Possession Worklist"
        description="Registration-completed cases awaiting possession readiness review, letter issue, and handover — F09-004."
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by booking, applicant, or unit"
        aria-label="Search possession worklist"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="Nothing pending"
          description="No registration-completed case is currently awaiting possession handover."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking No.</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Registration Completed</TableHead>
              <TableHead>Ageing (days)</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map(({ booking, application, registration }) => {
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
                  <TableCell>
                    {registration.completedAt ? format(new Date(registration.completedAt), "d MMM yyyy") : "—"}
                  </TableCell>
                  <TableCell className="font-tabular">{possessionAgeingDays(registration)}</TableCell>
                  <TableCell>
                    <Badge variant="create">Possession Pending</Badge>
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
