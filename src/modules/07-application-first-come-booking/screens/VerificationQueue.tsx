import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { AlertTriangle } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { EmptyState } from "@/shared/components/EmptyState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { Application } from "@/domain/types";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { applicationsGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const STATUS_LABEL: Record<Application["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "verification-pending": "Verification Pending",
  "clarification-requested": "Clarification Requested",
  recommended: "Recommended",
  approved: "Approved",
  rejected: "Rejected",
};

const STATUS_BADGE: Record<Application["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "verification-pending": "approve",
  "clarification-requested": "approve",
  recommended: "approve",
  approved: "create",
  rejected: "destructive",
};

/** F07-003 — Application Verification Queue: submitted applications awaiting officer scrutiny. */
export function VerificationQueue() {
  const { data: applications, isLoading: loadingApplications } = useQuery({
    queryKey: ["applications", "verification-queue"],
    queryFn: applicationsGateway.listForVerification,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });

  const isLoading = loadingApplications || loadingUnits;

  return (
    <PageContainer>
      <PageHeader
        title="Verification Queue"
        description="Submitted applications awaiting document scrutiny and approval — F07-003."
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : !applications || applications.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="Nothing to verify"
          description="No submitted applications are currently awaiting verification."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Applicant</TableHead>
              <TableHead>Unit</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Deficiency</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {applications.map((application) => {
              const unit = units?.find((u) => u.id === application.unitId);
              const hasDeficiency = application.status === "clarification-requested";

              return (
                <TableRow key={application.id}>
                  <TableCell className="font-medium">{application.applicant?.fullName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{unit?.unitNo ?? application.unitId}</TableCell>
                  <TableCell>{format(new Date(application.createdAt), "d MMM yyyy")}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[application.status]}>{STATUS_LABEL[application.status]}</Badge>
                  </TableCell>
                  <TableCell>
                    {hasDeficiency ? (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="size-3" />
                        Deficiency
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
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
