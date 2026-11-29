import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ClipboardCheck, Eye, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { nocPendingAgeDays } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { nocRequestsGateway } from "../mocks/gateway";
import type { NocRequest } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const WORKLIST_STATUSES: NocRequest["status"][] = ["scrutiny-pending", "under-approval"];

const STATUS_LABEL: Record<NocRequest["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "scrutiny-pending": "Scrutiny Pending",
  "under-approval": "Under Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
  issued: "Issued",
  reissued: "Reissued",
  withdrawn: "Withdrawn",
};

const STATUS_BADGE: Record<NocRequest["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "scrutiny-pending": "approve",
  "under-approval": "approve",
  approved: "create",
  rejected: "destructive",
  "sent-back": "destructive",
  "on-hold": "outline",
  issued: "create",
  reissued: "create",
  withdrawn: "destructive",
};

/**
 * F11-002 screen 3 — NOC Scrutiny Worklist: cases in Scrutiny Pending /
 * Under Approval, oldest first, plus pendency counts ("Calculations:
 * Approval-pendency counts only"). "View" opens the Scrutiny & Approval
 * Detail screen (F11-002 screens.md #4, `NocScrutinyDetail`) for the
 * checklist, remarks, approval actions, and decision timeline.
 */
export function NocScrutinyWorklist() {
  const { identity } = useIdentity();
  const badge = usePermission("11");
  const canView = identity.kind !== "citizen" && badge !== "—";

  const { data: allRequests, isLoading: loadingRequests } = useQuery({
    queryKey: ["nocRequests", "register"],
    queryFn: nocRequestsGateway.list,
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

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Scrutiny worklist not available"
          description="This identity has no scrutiny/approval access to Module 11 — switch to the Housing/Estate Officer or an approver identity to view the worklist."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequests || loadingBookings || loadingUnits;

  if (isLoading || !allRequests || !bookingRows || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const requests = allRequests
    .filter((r) => WORKLIST_STATUSES.includes(r.status))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const scrutinyPendingCount = requests.filter((r) => r.status === "scrutiny-pending").length;
  const underApprovalCount = requests.filter((r) => r.status === "under-approval").length;

  const bookingById = new Map(bookingRows.map((row) => [row.booking.id, row]));
  const citizenById = new Map((citizens ?? []).map((c) => [c.id, c]));

  function propertyLabel(bookingId: string) {
    const row = bookingById.get(bookingId);
    if (!row) return bookingId;
    const unit = units!.find((u) => u.id === row.booking.unitId);
    const project = unit ? projects?.find((p) => p.id === unit.projectId) : undefined;
    return `${unit?.unitNo ?? row.booking.unitId}${project ? ` — ${project.name}` : ""}`;
  }

  return (
    <PageContainer>
      <PageHeader
        title="NOC Scrutiny Worklist"
        description="Cases in Scrutiny Pending / Under Approval, oldest first — F11-002."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Scrutiny Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{scrutinyPendingCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Under Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{underApprovalCount}</p>
          </CardContent>
        </Card>
      </div>

      {requests.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nothing pending scrutiny"
          description="No NOC cases are currently in Scrutiny Pending or Under Approval."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>NOC No.</TableHead>
              <TableHead>Applicant</TableHead>
              <TableHead>Booking / Property</TableHead>
              <TableHead>Bank</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Pending Age</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((request) => {
              const citizen = citizenById.get(request.citizenId);
              const ageDays = nocPendingAgeDays(request);
              return (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">{request.id}</TableCell>
                  <TableCell>{citizen?.name ?? request.citizenId}</TableCell>
                  <TableCell className="text-muted-foreground">{propertyLabel(request.bookingId)}</TableCell>
                  <TableCell>{request.bankName}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1">
                      {ageDays >= 7 ? <AlertTriangle className="size-3.5 text-destructive" /> : null}
                      {ageDays} {ageDays === 1 ? "day" : "days"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to={request.id}>
                        <Eye className="size-4" />
                        View
                      </Link>
                    </Button>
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
