import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { format } from "date-fns";
import { toast } from "sonner";
import { ClipboardX, Download, Lock, ShieldCheck, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { balanceDueDate, outstandingBalance } from "@/domain/calculations";
import type { Application } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { formatRupees } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";

type BadgeVariant = "outline" | "approve" | "create" | "destructive";

const CASE_STATUS_LABEL: Record<Application["status"], string> = {
  draft: "Draft",
  submitted: "Submitted",
  "verification-pending": "Verification Pending",
  "clarification-requested": "Clarification Requested",
  recommended: "Recommended",
  approved: "Approved",
  rejected: "Rejected",
};

const CASE_STATUS_BADGE: Record<Application["status"], BadgeVariant> = {
  draft: "outline",
  submitted: "approve",
  "verification-pending": "approve",
  "clarification-requested": "approve",
  recommended: "approve",
  approved: "create",
  rejected: "destructive",
};

interface DownloadItem {
  id: string;
  label: string;
  description: string;
  available: boolean;
  releasedAt?: string;
  unavailableReason?: string;
}

/**
 * F06-005 — My Housing: Status Timeline & Downloads (component-map.md's
 * `CaseTimeline`, `/portal/my-housing/:caseId`). `caseId` resolves to the
 * root `Application.id` — the one identifier that persists across the whole
 * journey, since a `Booking` only exists once the application is approved.
 * Allotment/deed/registration/possession/refund artefacts have no data
 * source yet (Modules 09/10 are still `ComingSoon` per CLAUDE.md's build
 * state) so those rows always render as released-pending with an
 * explanation, per F06-005's "unavailable-document explanation" rule,
 * rather than fabricating fixtures ahead of their module's phase.
 */
export function MyHousingDetail() {
  const { caseId } = useParams<{ caseId: string }>();
  const { identity } = useIdentity();
  const [downloadedAt, setDownloadedAt] = useState<Record<string, string>>({});

  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", caseId],
    queryFn: () => applicationsGateway.get(caseId!),
    enabled: !!caseId,
  });
  const { data: bookingInfo, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", "byApplication", caseId],
    queryFn: () => bookingsGateway.getByApplicationId(caseId!),
    enabled: !!caseId,
  });
  const { data: unit } = useQuery({
    queryKey: ["units", application?.unitId],
    queryFn: () => unitsGateway.get(application!.unitId),
    enabled: !!application,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="My Housing is citizen-only"
          description="Switch to the Citizen identity to view your case status."
        />
      </PageContainer>
    );
  }

  if (loadingApplication || loadingBooking) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-72 w-full" />
      </PageContainer>
    );
  }

  // Ownership isolation (F06-004) — a case that doesn't exist and one that
  // isn't the logged-in citizen's own are shown identically, so the empty
  // state can't be used to probe for other citizens' application IDs.
  if (!application || application.citizenId !== identity.citizenId) {
    return (
      <PageContainer>
        <EmptyState
          icon={ClipboardX}
          title="Case not found"
          description="This case doesn't exist, or doesn't belong to your account."
          action={
            <Button asChild variant="outline">
              <Link to="/portal/my-housing">Back to My Housing</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const booking = bookingInfo?.booking;
  const due = bookingInfo?.due;
  const attempt = bookingInfo?.attempt;
  const outstanding = due ? outstandingBalance(due) : 0;
  const rejected = application.status === "rejected";

  const steps: TimelineStep[] = [
    {
      id: "applied",
      title: "Application submitted",
      timestamp: application.status !== "draft" ? format(new Date(application.createdAt), "d MMM yyyy") : undefined,
      description: application.status === "draft" ? "Finish and submit your application to begin." : undefined,
      status: application.status === "draft" ? "current" : "complete",
    },
  ];

  if (rejected) {
    steps.push({
      id: "verified",
      title: "Application not approved",
      timestamp: format(new Date(application.updatedAt), "d MMM yyyy"),
      description: "Contact Citizen Support for the reason and next steps.",
      status: "current",
    });
  } else {
    const verifiedStatus: TimelineStep["status"] =
      application.status === "draft"
        ? "upcoming"
        : ["approved"].includes(application.status) || !!booking
          ? "complete"
          : "current";
    steps.push({
      id: "verified",
      title: "Verified by Housing Officer",
      description:
        application.status === "clarification-requested"
          ? "Clarification requested — see next action below."
          : application.status === "verification-pending" || application.status === "submitted"
            ? "Under review by the Housing Officer."
            : application.status === "recommended"
              ? "Recommended for approval."
              : undefined,
      status: verifiedStatus,
    });

    steps.push({
      id: "booked",
      title: "Booking confirmed",
      timestamp: booking ? format(new Date(booking.bookingDate), "d MMM yyyy") : undefined,
      description: booking
        ? `Booking ${booking.id}`
        : application.status === "approved"
          ? "Complete payment to confirm your booking."
          : undefined,
      status: booking ? "complete" : application.status === "approved" ? "current" : "upcoming",
    });

    steps.push({
      id: "paid",
      title: "Booking amount paid",
      description: due
        ? due.status === "settled"
          ? `${formatRupees(due.paidAmount)} paid in full.`
          : `${formatRupees(outstanding)} due by ${format(balanceDueDate(booking!), "d MMM yyyy")}.`
        : undefined,
      status: due ? (due.status === "settled" ? "complete" : "current") : "upcoming",
    });

    steps.push({
      id: "allotted",
      title: "Allotment letter issued",
      description: "Released by the Housing Officer once allotment is finalized.",
      status: "upcoming",
    });
    steps.push({
      id: "registered",
      title: "Sale deed registered",
      description: "Released once registration is completed.",
      status: "upcoming",
    });
    steps.push({
      id: "possessed",
      title: "Possession handed over",
      description: "Released at possession handover.",
      status: "upcoming",
    });
  }

  const downloads: DownloadItem[] = [
    {
      id: "acknowledgement",
      label: "Application acknowledgement",
      description: `Application ${application.id}`,
      available: application.status !== "draft",
      releasedAt: application.status !== "draft" ? application.createdAt : undefined,
      unavailableReason: "Available once you submit your application.",
    },
    {
      id: "booking-confirmation",
      label: "Booking confirmation",
      description: booking ? `Booking ${booking.id}` : "Issued when your booking is confirmed",
      available: !!booking,
      releasedAt: booking?.bookingDate,
      unavailableReason: "Released once your booking is confirmed.",
    },
    {
      id: "payment-receipt",
      label: "Payment receipt",
      description: attempt?.gatewayRef ? `Ref. ${attempt.gatewayRef}` : "Booking amount payment receipt",
      available: attempt?.status === "success",
      unavailableReason: "Released after a successful payment.",
    },
    {
      id: "allotment-letter",
      label: "Allotment letter",
      description: "Confirms your unit allotment",
      available: false,
      unavailableReason: "Released by the Housing Officer once allotment is finalized.",
    },
    {
      id: "deed-draft",
      label: "Approved deed draft",
      description: "Draft sale deed for your review",
      available: false,
      unavailableReason: "Released once your deed draft is prepared and approved.",
    },
    {
      id: "registered-deed",
      label: "Registered deed",
      description: "Final registered sale deed",
      available: false,
      unavailableReason: "Released after registration is completed.",
    },
    {
      id: "possession-letter",
      label: "Possession letter",
      description: "Confirms handover of possession",
      available: false,
      unavailableReason: "Released at possession handover.",
    },
  ];

  if (booking?.status === "cancelled") {
    downloads.push({
      id: "refund-artefacts",
      label: "Cancellation & refund communication",
      description: "Refund advice and cancellation letter",
      available: false,
      unavailableReason: "Released once the Accounts Officer processes your refund.",
    });
  }

  function handleDownload(item: DownloadItem) {
    toast.success(`Downloading ${item.label}…`);
    setDownloadedAt((prev) => ({ ...prev, [item.id]: new Date().toISOString() }));
  }

  return (
    <PageContainer>
      <PageHeader
        title={project ? `${project.name} — ${unit?.unitNo ?? application.unitId}` : `Case ${application.id}`}
        description={`Application ${application.id}${booking ? ` · Booking ${booking.id}` : ""}`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/portal/my-housing">← Back to My Housing</Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle className="text-base">Case summary</CardTitle>
              <CardDescription>{unit?.propertyType ?? "Housing unit"}</CardDescription>
            </div>
            <Badge variant={booking ? (booking.status === "confirmed" ? "create" : booking.status === "cancelled" ? "destructive" : "approve") : CASE_STATUS_BADGE[application.status]}>
              {booking
                ? booking.status === "confirmed"
                  ? "Booking Confirmed"
                  : booking.status === "cancelled"
                    ? "Booking Cancelled"
                    : "Payment Pending"
                : CASE_STATUS_LABEL[application.status]}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">Applied On</p>
            <p className="font-medium">{format(new Date(application.createdAt), "d MMM yyyy")}</p>
          </div>
          {due ? (
            <>
              <div>
                <p className="text-muted-foreground">Amount Paid</p>
                <p className="font-medium">
                  {formatRupees(due.paidAmount)} / {formatRupees(due.totalPayable)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Balance Due</p>
                <p className="font-medium">
                  {outstanding > 0 ? `${formatRupees(outstanding)} by ${format(balanceDueDate(booking!), "d MMM yyyy")}` : "Fully paid"}
                </p>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Status timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <Timeline steps={steps} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Downloads</CardTitle>
          <CardDescription>Only documents released for this case are available to download.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col divide-y divide-border">
          {downloads.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                  {item.available ? (
                    <ShieldCheck aria-hidden className="size-4 text-badge-approve" />
                  ) : (
                    <Lock aria-hidden className="size-4 text-muted-foreground" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                  {!item.available ? (
                    <p className="mt-0.5 text-xs text-muted-foreground italic">{item.unavailableReason}</p>
                  ) : item.releasedAt ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Released {format(new Date(item.releasedAt), "d MMM yyyy")}
                    </p>
                  ) : null}
                  {downloadedAt[item.id] ? (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Downloaded {format(new Date(downloadedAt[item.id]), "d MMM yyyy, h:mm a")}
                    </p>
                  ) : null}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant={item.available ? "outline" : "ghost"}
                disabled={!item.available}
                onClick={() => handleDownload(item)}
                className="shrink-0 gap-1.5"
              >
                <Download aria-hidden className="size-3.5" />
                Download
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Next action</CardTitle>
        </CardHeader>
        <CardContent>
          {application.status === "draft" ? (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">Your application is still a draft.</p>
              <Button asChild size="sm">
                <Link to={`/portal/applications/new/${application.unitId}/applicant-details`}>Resume Application</Link>
              </Button>
            </div>
          ) : rejected ? (
            <p className="text-sm text-muted-foreground">
              This application was not approved — contact Citizen Support for details.
            </p>
          ) : application.status === "clarification-requested" ? (
            <p className="text-sm text-muted-foreground">
              The Housing Officer has requested clarification on your application — contact Citizen Support to respond.
            </p>
          ) : booking ? (
            outstanding > 0 ? (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">
                  {formatRupees(outstanding)} balance due by {format(balanceDueDate(booking), "d MMM yyyy")}.
                </p>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/portal/applications/new/${application.unitId}/confirmed`}>View Booking</Link>
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted-foreground">Your booking is fully paid.</p>
                <Button asChild size="sm" variant="outline">
                  <Link to={`/portal/applications/new/${application.unitId}/confirmed`}>View Booking</Link>
                </Button>
              </div>
            )
          ) : application.status === "approved" ? (
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground">Your application is approved — complete payment to book.</p>
              <Button asChild size="sm">
                <Link to={`/portal/applications/new/${application.unitId}/payment`}>Complete Payment</Link>
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Awaiting the next step — check back soon.</p>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
