import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HandCoins, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { eligibleRefund, pendingAgeDays } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { cancellationsGateway, refundCasesGateway } from "../mocks/gateway";
import type { RefundCase } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "destructive";

const PENDING_STATUSES: RefundCase["status"][] = ["calculated", "processing", "on-hold"];

const STATUS_LABEL: Record<RefundCase["status"], string> = {
  calculated: "Calculated",
  processing: "Processing",
  completed: "Completed",
  "on-hold": "On Hold",
  rejected: "Rejected",
};

const STATUS_BADGE: Record<RefundCase["status"], BadgeVariant> = {
  calculated: "approve",
  processing: "approve",
  completed: "approve",
  "on-hold": "outline",
  rejected: "destructive",
};

/**
 * F10-002 screen 3 — Refund Worklist: approved cancellations pending refund
 * calculation/processing (status calculated / processing / on-hold —
 * completed/rejected cases are done and drop off). A pure list — the
 * deduction-preview and processing actions live in the separate Refund
 * Calculation & Processing detail screen (F10-002 screen 4), not built here.
 */
export function RefundWorklist() {
  const { identity } = useIdentity();
  const badge = usePermission("10");
  const canView = identity.kind !== "citizen" && badge !== "—";
  const [search, setSearch] = useState("");

  const { data: refundCases, isLoading: loadingRefundCases } = useQuery({
    queryKey: ["refundCases", "worklist"],
    queryFn: refundCasesGateway.list,
    enabled: canView,
  });
  const { data: cancellationRequests, isLoading: loadingCancellations } = useQuery({
    queryKey: ["cancellationRequests", "register"],
    queryFn: cancellationsGateway.list,
    enabled: canView,
  });
  const { data: bookingRows, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "register"],
    queryFn: bookingsGateway.list,
    enabled: canView,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
    enabled: canView,
  });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list, enabled: canView });
  const { data: citizens } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list, enabled: canView });

  const isLoading = loadingRefundCases || loadingCancellations || loadingBookings || loadingUnits;

  const rows = useMemo(() => {
    if (!refundCases || !cancellationRequests || !bookingRows || !units) return [];
    const requestById = new Map(cancellationRequests.map((r) => [r.id, r]));
    const bookingById = new Map(bookingRows.map((row) => [row.booking.id, row]));
    const citizenById = new Map((citizens ?? []).map((c) => [c.id, c]));

    return refundCases
      .filter((refundCase) => PENDING_STATUSES.includes(refundCase.status))
      .map((refundCase) => {
        const request = requestById.get(refundCase.cancellationId);
        const bookingRow = bookingById.get(refundCase.bookingId);
        const unit = bookingRow ? units.find((u) => u.id === bookingRow.booking.unitId) : undefined;
        const project = unit ? projects?.find((p) => p.id === unit.projectId) : undefined;
        const citizen = request ? citizenById.get(request.citizenId) : undefined;
        const amount = eligibleRefund(
          unit?.pricing.bookingAmount ?? 0,
          refundCase.eligiblePaidAmount,
          refundCase.deductionPercent,
          refundCase.approvedAdjustments,
        );
        return {
          refundCase,
          citizenName: citizen?.name ?? request?.citizenId ?? "—",
          propertyLabel: `${unit?.unitNo ?? refundCase.bookingId}${project ? ` — ${project.name}` : ""}`,
          amount,
          ageDays: pendingAgeDays(refundCase.updatedAt),
        };
      });
  }, [refundCases, cancellationRequests, bookingRows, units, projects, citizens]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) =>
      [row.refundCase.id, row.refundCase.bookingId, row.citizenName, row.propertyLabel]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [rows, search]);

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Refund Worklist not available"
          description="This identity has no refund-processing access to Module 10 — switch to the Accounts Officer identity to view the worklist."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Refund Worklist"
        description="Approved cancellations pending refund calculation/processing — F10-002."
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by refund ref, citizen, or property"
        aria-label="Search refund worklist"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={HandCoins}
          title="Nothing pending"
          description="No approved cancellation is currently awaiting refund calculation or processing."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Refund Ref</TableHead>
              <TableHead>Citizen</TableHead>
              <TableHead>Booking / Property</TableHead>
              <TableHead>Eligible Amount</TableHead>
              <TableHead>Deduction</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ageing (days)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map(({ refundCase, citizenName, propertyLabel, amount, ageDays }) => (
              <TableRow key={refundCase.id}>
                <TableCell className="font-medium">
                  <Link to={refundCase.id} className="hover:underline">
                    {refundCase.id}
                  </Link>
                </TableCell>
                <TableCell>{citizenName}</TableCell>
                <TableCell className="text-muted-foreground">{propertyLabel}</TableCell>
                <TableCell className="font-tabular">{formatRupees(amount)}</TableCell>
                <TableCell className="text-muted-foreground">{Math.round(refundCase.deductionPercent * 100)}%</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE[refundCase.status]}>{STATUS_LABEL[refundCase.status]}</Badge>
                </TableCell>
                <TableCell className="font-tabular">{ageDays}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
