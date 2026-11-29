import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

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
 * F11-004 screen 7 — NOC Case History: the chronological, immutable record
 * of every action taken on a case (draft through issuance/reissue/withdraw),
 * plus the reissue/withdrawal counts F11-004's Calculations call for. Sits
 * at `cases/:caseId/history` — a read-only complement to the action screens
 * (Scrutiny & Approval Detail, Letter Issuance, Reissue/Withdraw).
 */
export function NocCaseHistory() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity } = useIdentity();
  const badge = usePermission("11");

  const isCitizen = identity.kind === "citizen";
  const canViewAtAll = badge !== "—";

  const { data: request, isLoading: loadingRequest } = useQuery({
    queryKey: ["nocRequests", caseId],
    queryFn: () => nocRequestsGateway.get(caseId!),
    enabled: !!caseId && canViewAtAll,
  });
  const { data: citizen } = useQuery({
    queryKey: ["citizens", request?.citizenId],
    queryFn: () => citizensGateway.get(request!.citizenId),
    enabled: !!request,
  });
  const { data: bookingRecord, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", request?.bookingId],
    queryFn: () => bookingsGateway.get(request!.bookingId),
    enabled: !!request,
  });
  const { data: unit } = useQuery({
    queryKey: ["units", bookingRecord?.booking.unitId],
    queryFn: () => unitsGateway.get(bookingRecord!.booking.unitId),
    enabled: !!bookingRecord,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  if (!canViewAtAll) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Case history not available"
          description="This identity has no access to Module 11 — switch identities to view NOC case history."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingRequest || (!!request && loadingBooking);

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!request || (isCitizen && request.citizenId !== identity.citizenId)) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Case not found"
          description={`No NOC case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Cases</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const reissueCount = Math.max((request.issuances?.length ?? 0) - 1, 0);
  const withdrawalCount = request.status === "withdrawn" ? 1 : 0;

  const timelineSteps: TimelineStep[] = request.history
    .slice()
    .sort((a, b) => a.at.localeCompare(b.at))
    .map((entry) => ({
      id: entry.id,
      title: entry.action,
      description: `${entry.actor}${entry.remarks ? ` — ${entry.remarks}` : ""}`,
      timestamp: format(new Date(entry.at), "d MMM yyyy, h:mm a"),
      status: "complete",
    }));

  const propertyLabel = `${unit?.unitNo ?? bookingRecord?.booking.unitId ?? "—"}${project ? ` — ${project.name}` : ""}`;

  return (
    <PageContainer>
      <PageHeader
        title={`NOC Case History — ${request.id}`}
        description="Chronological, immutable case history — F11-004."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="../..">
              <ArrowLeft />
              Back to Cases
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Case Summary</CardTitle>
            <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
            <dt className="text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{citizen?.name ?? request.citizenId}</dd>
            <dt className="text-muted-foreground">Property</dt>
            <dd className="font-medium">{propertyLabel}</dd>
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-medium">{request.bankName}</dd>
            <dt className="text-muted-foreground">Loan Reference</dt>
            <dd className="font-medium">{request.loanRef ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Reissue Count</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{reissueCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Withdrawal Count</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{withdrawalCount}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Case History</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline steps={timelineSteps} />
        </CardContent>
      </Card>
    </PageContainer>
  );
}
