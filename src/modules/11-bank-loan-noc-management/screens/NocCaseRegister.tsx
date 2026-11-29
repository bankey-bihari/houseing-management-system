import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ClipboardList, Eye, FileText, History, Printer, RefreshCw } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { nocRequestsGateway } from "../mocks/gateway";
import type { NocRequest } from "@/domain/types";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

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
 * F11-001 screen 2 — NOC Case Register: the draft/submitted case list.
 * Citizens see only their own cases ("My NOC Requests"); every other
 * non-"—" identity (NOC desk/Housing-Estate Officer's F, and the V/A
 * oversight roles per roles-in-module.md) sees the full register. Selecting
 * a row opens its acknowledgement + case history, mirroring the Acknowledgement
 * the capture form (NocRequestForm) shows right after Submit.
 */
export function NocCaseRegister() {
  const { identity } = useIdentity();
  const badge = usePermission("11");
  const isCitizen = identity.kind === "citizen";
  const [selected, setSelected] = useState<NocRequest | null>(null);

  const { data: requests, isLoading: loadingRequests } = useQuery({
    queryKey: isCitizen ? ["nocRequests", "citizen", identity.citizenId] : ["nocRequests", "register"],
    queryFn: () => (isCitizen ? nocRequestsGateway.listByCitizen(identity.citizenId!) : nocRequestsGateway.list()),
    enabled: !isCitizen || !!identity.citizenId,
  });
  const { data: bookingRows, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "register"],
    queryFn: bookingsGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });
  const { data: citizens } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list });

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ClipboardList}
          title="NOC Case Register not available"
          description="This identity has no access to Module 11 — switch identities to view NOC cases."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequests || loadingBookings || loadingUnits;

  if (isLoading || !requests || !bookingRows || !units) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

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
        title={isCitizen ? "My NOC Requests" : "NOC Case Register"}
        description="Draft and submitted bank/loan NOC cases — F11-001."
        actions={
          <div className="flex items-center gap-2">
            {isCitizen ? null : (
              <Button asChild variant="outline" size="sm">
                <Link to="../scrutiny">Scrutiny Worklist</Link>
              </Button>
            )}
            <Button asChild variant="outline" size="sm">
              <Link to="..">Raise NOC Request</Link>
            </Button>
          </div>
        }
      />

      {requests.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No NOC requests yet"
          description={
            isCitizen
              ? "Raise an NOC request against an eligible booking to see it listed here."
              : "NOC cases will appear here once a citizen or officer raises a request."
          }
          action={
            <Button asChild>
              <Link to="..">Raise NOC Request</Link>
            </Button>
          }
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>NOC No.</TableHead>
              {isCitizen ? null : <TableHead>Applicant</TableHead>}
              <TableHead>Booking / Property</TableHead>
              <TableHead>Bank</TableHead>
              <TableHead>Loan Ref.</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last Updated</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {requests.map((request) => {
              const citizen = citizenById.get(request.citizenId);
              return (
                <TableRow key={request.id}>
                  <TableCell className="font-medium">{request.id}</TableCell>
                  {isCitizen ? null : <TableCell>{citizen?.name ?? request.citizenId}</TableCell>}
                  <TableCell className="text-muted-foreground">{propertyLabel(request.bookingId)}</TableCell>
                  <TableCell>{request.bankName}</TableCell>
                  <TableCell className="text-muted-foreground">{request.loanRef ?? "—"}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(request.updatedAt), "d MMM yyyy, h:mm a")}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setSelected(request)}>
                        <Eye className="size-4" />
                        View
                      </Button>
                      {!isCitizen && request.status === "approved" ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`${request.id}/issue`}>
                            <FileText className="size-4" />
                            Issue
                          </Link>
                        </Button>
                      ) : null}
                      {(request.status === "issued" || request.status === "reissued") ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`${request.id}/issue`}>
                            <FileText className="size-4" />
                            {isCitizen ? "Download" : "Issued Copy"}
                          </Link>
                        </Button>
                      ) : null}
                      {!isCitizen && (request.status === "issued" || request.status === "reissued") ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link to={`${request.id}/reissue`}>
                            <RefreshCw className="size-4" />
                            Reissue/Withdraw
                          </Link>
                        </Button>
                      ) : null}
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`${request.id}/history`}>
                          <History className="size-4" />
                          History
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>NOC Request Acknowledgement — {selected.id}</DialogTitle>
                <DialogDescription>{propertyLabel(selected.bookingId)}</DialogDescription>
              </DialogHeader>

              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Status</dt>
                  <dd>
                    <Badge variant={STATUS_BADGE[selected.status]}>{STATUS_LABEL[selected.status]}</Badge>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Applicant</dt>
                  <dd className="font-medium">{citizenById.get(selected.citizenId)?.name ?? selected.citizenId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Bank</dt>
                  <dd className="font-medium">{selected.bankName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Loan Reference</dt>
                  <dd className="font-medium">{selected.loanRef ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Channel</dt>
                  <dd className="font-medium">{selected.channel === "officer-assisted" ? "Officer-Assisted" : "Online"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Last Updated</dt>
                  <dd className="font-medium">{format(new Date(selected.updatedAt), "d MMM yyyy, h:mm a")}</dd>
                </div>
              </dl>

              <div>
                <p className="mb-2 text-xs text-muted-foreground">Case History</p>
                <ul className="flex flex-col gap-2">
                  {selected.history.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                    >
                      <span>
                        {entry.action} — <span className="text-muted-foreground">{entry.actor}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {format(new Date(entry.at), "d MMM yyyy, h:mm a")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex justify-end border-t border-border pt-4 print:hidden">
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="size-4" />
                  Print Acknowledgement
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
