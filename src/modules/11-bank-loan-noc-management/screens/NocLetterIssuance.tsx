import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Download, FileQuestion, FileText, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { nocRequestsGateway } from "../mocks/gateway";
import { NOC_LETTER_TEMPLATE } from "../mocks/fixtures";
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

function mergeTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/{{(\w+)}}/g, (_, key: string) => values[key] ?? "");
}

/**
 * F11-003 screen 5 — NOC Letter Issuance & Download: template-based letter
 * preparation/review for an approved case, issue control (Housing/Estate
 * Officer only), the numbered issued copy, and download + its history. Sits
 * at `cases/:caseId/issue`, a step beyond the F11-002 scrutiny/approval
 * detail — reached once a case's status is "approved".
 */
export function NocLetterIssuance() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("11");

  const [issueOpen, setIssueOpen] = useState(false);
  const [signatory, setSignatory] = useState("");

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

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["nocRequests"] });

  const issueMutation = useMutation({
    mutationFn: () => nocRequestsGateway.issue(request!.id, identity.label, signatory),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.id} issued`);
      setIssueOpen(false);
      setSignatory("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const downloadMutation = useMutation({
    mutationFn: () => nocRequestsGateway.recordDownload(request!.id, identity.label),
    onSuccess: () => {
      invalidate();
      window.print();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canViewAtAll) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="NOC issuance not available"
          description="This identity has no access to Module 11 — switch to the Housing/Estate Officer or an oversight identity."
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

  const isNocDesk = badge === "F";
  const issuances = [...(request.issuances ?? [])].sort((a, b) => b.version - a.version);
  const currentIssuance = issuances[0];
  const canIssue = isNocDesk && request.status === "approved";
  const canDownload = !!currentIssuance && request.status !== "withdrawn";

  const propertyLabel = `${unit?.unitNo ?? bookingRecord?.booking.unitId ?? "—"}${project ? ` — ${project.name}` : ""}`;
  const applicantName = citizen?.name ?? request.citizenId;

  const letterBody = mergeTemplate(NOC_LETTER_TEMPLATE, {
    bankName: request.bankName,
    applicantName,
    propertyLabel,
    bookingId: request.bookingId,
    loanRef: request.loanRef ?? "—",
  });

  return (
    <PageContainer>
      <PageHeader
        title={`NOC Letter Issuance — ${request.id}`}
        description="Template preparation, review, issue control, and download — F11-003."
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
            <dd className="font-medium">{applicantName}</dd>
            <dt className="text-muted-foreground">Property</dt>
            <dd className="font-medium">{propertyLabel}</dd>
            <dt className="text-muted-foreground">Bank</dt>
            <dd className="font-medium">{request.bankName}</dd>
            <dt className="text-muted-foreground">Loan Reference</dt>
            <dd className="font-medium">{request.loanRef ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      {request.status === "approved" ? (
        <Card className="print:hidden">
          <CardHeader>
            <CardTitle>1. Template Prep &amp; Review</CardTitle>
            <CardDescription>
              Review the merged NOC letter against the BDA-configured template before issue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="rounded-md border border-border bg-muted/40 p-4 text-sm whitespace-pre-wrap">{letterBody}</pre>
          </CardContent>
          {canIssue ? (
            <CardFooter className="border-t border-border pt-4">
              <Button size="sm" onClick={() => setIssueOpen(true)}>
                <FileText className="size-4" />
                Issue NOC
              </Button>
            </CardFooter>
          ) : (
            <CardFooter className="border-t border-border pt-4">
              <p className="text-sm text-muted-foreground">Only the Housing/Estate Officer (NOC Desk) can issue this case.</p>
            </CardFooter>
          )}
        </Card>
      ) : null}

      {currentIssuance ? (
        <Card>
          <CardHeader>
            <CardTitle>{request.status === "approved" ? "2" : "1"}. Issued Copy</CardTitle>
            <CardDescription>
              NOC No. {currentIssuance.nocNumber} — Version {currentIssuance.version}, issued{" "}
              {format(new Date(currentIssuance.issuedAt), "d MMM yyyy, h:mm a")} by {currentIssuance.issuedBy}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div id="noc-letter-print" className="rounded-md border border-border p-6 text-sm whitespace-pre-wrap">
              <p className="mb-4 text-center font-semibold uppercase tracking-wide">
                Bangalore Development Authority — No Objection Certificate
              </p>
              <p className="mb-4 text-xs text-muted-foreground">
                NOC No: {currentIssuance.nocNumber} &nbsp;|&nbsp; Date:{" "}
                {format(new Date(currentIssuance.issuedAt), "d MMM yyyy")}
              </p>
              {letterBody}
              <p className="mt-6 text-xs text-muted-foreground">Authorized Signatory: {currentIssuance.issuedBy}</p>
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 print:hidden">
            {request.status === "withdrawn" ? (
              <p className="text-sm text-muted-foreground">This NOC has been withdrawn and is no longer available for download.</p>
            ) : (
              <Button size="sm" variant="outline" disabled={!canDownload || downloadMutation.isPending} onClick={() => downloadMutation.mutate()}>
                <Download className="size-4" />
                Download
              </Button>
            )}
          </CardFooter>
        </Card>
      ) : null}

      {issuances.length > 0 ? (
        <Card className="print:hidden">
          <CardHeader>
            <CardTitle>Download History</CardTitle>
          </CardHeader>
          <CardContent>
            {issuances.every((i) => i.downloads.length === 0) ? (
              <p className="text-sm text-muted-foreground">No downloads recorded yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>NOC No.</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Downloaded By</TableHead>
                    <TableHead>Downloaded At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issuances.flatMap((issuance) =>
                    issuance.downloads.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell className="font-medium">{issuance.nocNumber}</TableCell>
                        <TableCell>{issuance.version}</TableCell>
                        <TableCell>{event.downloadedBy}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(event.downloadedAt), "d MMM yyyy, h:mm a")}
                        </TableCell>
                      </TableRow>
                    )),
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={issueOpen} onOpenChange={setIssueOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue NOC Letter</DialogTitle>
            <DialogDescription>
              Confirms issuance and generates the numbered copy. This action cannot be undone from this screen.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Authorized Signatory</label>
            <Input value={signatory} onChange={(e) => setSignatory(e.target.value)} placeholder="e.g. Deputy Commissioner (Housing)" />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button disabled={!signatory.trim() || issueMutation.isPending} onClick={() => issueMutation.mutate()}>
              Issue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
