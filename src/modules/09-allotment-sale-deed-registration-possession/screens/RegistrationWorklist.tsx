import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ShieldOff, Stamp } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { registrationAgeingDays } from "@/domain/calculations";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { registrationGateway } from "../mocks/gateway";

/** F09-003 — Registration Worklist: approved sale-deed cases awaiting offline registration particulars capture and registered-deed upload. */
export function RegistrationWorklist() {
  const permission = usePermission("09");
  const [search, setSearch] = useState("");

  const { data: rows, isLoading: loadingRows } = useQuery({
    queryKey: ["registration", "pending-worklist"],
    queryFn: registrationGateway.listEligible,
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
          description="Your current identity doesn't have access to the registration worklist."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Registration Worklist"
        description="Approved deed cases awaiting offline registration particulars and registered-deed upload — F09-003."
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by booking, applicant, or unit"
        aria-label="Search registration worklist"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Stamp}
          title="Nothing pending"
          description="No approved sale deed is currently awaiting registration particulars or deed upload."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Booking No.</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Deed Approved</TableHead>
              <TableHead>Ageing (days)</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map(({ booking, application, deed }) => {
              const unit = units?.find((u) => u.id === booking.unitId);
              const approvedAt = deed.approvalHistory.find((event) => event.action === "approved")?.at;
              return (
                <TableRow key={booking.id}>
                  <TableCell className="font-medium">
                    <Link to={booking.id} className="hover:underline">
                      {booking.id}
                    </Link>
                  </TableCell>
                  <TableCell>{application?.applicant?.fullName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{unit?.unitNo ?? booking.unitId}</TableCell>
                  <TableCell>{approvedAt ? format(new Date(approvedAt), "d MMM yyyy") : "—"}</TableCell>
                  <TableCell className="font-tabular">{registrationAgeingDays(deed)}</TableCell>
                  <TableCell>
                    <Badge variant="create">Registration Pending</Badge>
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
