import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertTriangle,
  Ban,
  FileWarning,
  Home as HomeIcon,
  IndianRupee,
  Lock,
  Search,
  ShieldAlert,
  Unlock,
} from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { balanceDueDate, daysUntilDue, outstandingBalance } from "@/domain/calculations";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { KpiCard } from "@/shared/components/KpiCard";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { formatRupeesCompact } from "@/shared/lib/format";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { duesGateway } from "@/modules/08-online-payment-management/mocks/gateway";
import { cancellationsGateway } from "@/modules/10-cancellation-refund-auto-cancellation/mocks/gateway";
import { nocRequestsGateway } from "@/modules/11-bank-loan-noc-management/mocks/gateway";

/**
 * F06-004 / F14-005 — Portal Landing (Dashboard). Merges the citizen
 * "Welcome" landing with the former standalone "My Status" screen
 * (modules/14 CitizenDashboard) into a single /portal index: onboarding +
 * live inventory for a citizen with no cases yet, personal status/balances/
 * alerts once they have at least one application.
 */

const GETTING_STARTED: TimelineStep[] = [
  { id: "browse", title: "Browse published homes", description: "Explore live inventory across BDA's published projects — no waiting required.", status: "current" },
  { id: "apply", title: "Apply for a unit", description: "Submit your application online in minutes once you've found the right home.", status: "upcoming" },
  { id: "pay", title: "Pay booking amount", description: "Secure your booking with a fast, tracked online payment.", status: "upcoming" },
  { id: "track", title: "Track allotment to possession", description: "Follow every milestone — allotment, sale deed, registration, possession — from this dashboard.", status: "upcoming" },
];

interface Alert {
  id: string;
  tone: "overdue" | "action-needed";
  title: string;
  description: string;
  href: string;
}

export function PortalLanding() {
  const { identity } = useIdentity();
  const citizenId = identity.citizenId;

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects", "published"],
    queryFn: projectsGateway.listPublished,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units"],
    queryFn: unitsGateway.list,
  });
  const { data: applications, isLoading: loadingApplications } = useQuery({
    queryKey: ["analytics", "citizen-dashboard", "applications", citizenId],
    queryFn: () => applicationsGateway.listByCitizen(citizenId!),
    enabled: !!citizenId,
  });
  const { data: bookings, isLoading: loadingBookings } = useQuery({
    queryKey: ["analytics", "citizen-dashboard", "bookings", citizenId],
    queryFn: () => bookingsGateway.listByCitizen(citizenId!),
    enabled: !!citizenId,
  });
  const { data: ledger, isLoading: loadingLedger } = useQuery({
    queryKey: ["analytics", "citizen-dashboard", "dues", citizenId],
    queryFn: () => duesGateway.listByCitizen(citizenId!),
    enabled: !!citizenId,
  });
  const { data: cancellations, isLoading: loadingCancellations } = useQuery({
    queryKey: ["analytics", "citizen-dashboard", "cancellations", citizenId],
    queryFn: () => cancellationsGateway.listByCitizen(citizenId!),
    enabled: !!citizenId,
  });
  const { data: nocRequests, isLoading: loadingNoc } = useQuery({
    queryKey: ["analytics", "citizen-dashboard", "noc", citizenId],
    queryFn: () => nocRequestsGateway.listByCitizen(citizenId!),
    enabled: !!citizenId,
  });

  const isLoading =
    loadingProjects ||
    loadingUnits ||
    loadingApplications ||
    loadingBookings ||
    loadingLedger ||
    loadingCancellations ||
    loadingNoc;

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  const hasCases = (applications?.length ?? 0) > 0;

  const publishedIds = new Set(projects?.map((p) => p.id) ?? []);
  const availableCount = (units ?? []).filter(
    (u) => publishedIds.has(u.projectId) && u.status === "available",
  ).length;

  if (!hasCases) {
    return (
      <PageContainer>
        <PageHeader
          title="Dashboard"
          description={`Citizen ID ${citizenId ?? "—"} — your personal BDA housing dashboard.`}
          actions={
            <Button asChild>
              <Link to="/portal/inventory">Browse homes</Link>
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Getting started</CardTitle>
              <CardDescription>
                You haven&apos;t applied for a unit yet — here&apos;s the path from browse to possession.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Timeline steps={GETTING_STARTED} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HomeIcon aria-hidden className="size-4" /> Live inventory
              </CardTitle>
              <CardDescription>Published and open for application right now.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="font-tabular text-2xl font-semibold">{projects?.length ?? 0}</p>
                  <p className="text-xs text-muted-foreground">Published projects</p>
                </div>
                <div>
                  <p className="font-tabular text-2xl font-semibold">{availableCount}</p>
                  <p className="text-xs text-muted-foreground">Homes available</p>
                </div>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/portal/inventory">
                  <Search aria-hidden className="size-4" /> Browse inventory
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    );
  }

  const bookingByApplicationId = new Map(bookings!.map((row) => [row.booking.applicationId, row]));
  const ledgerByBookingId = new Map(ledger!.map((row) => [row.booking.id, row]));

  // "Most-advanced" case: confirmed booking with the highest outstanding progress, else the latest application.
  const rankedApplications = [...applications!].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const leadApplication =
    rankedApplications.find((a) => bookingByApplicationId.has(a.id)) ?? rankedApplications[0];
  const leadBooking = bookingByApplicationId.get(leadApplication.id)?.booking;
  const leadLedger = leadBooking ? ledgerByBookingId.get(leadBooking.id) : undefined;
  const leadOutstanding = leadLedger ? leadLedger.totalOutstanding : 0;

  const totals = ledger!.reduce(
    (sum, row) => ({
      paid: sum.paid + row.totalPaid,
      outstanding: sum.outstanding + row.totalOutstanding,
    }),
    { paid: 0, outstanding: 0 },
  );

  // Unlocked-artefact count — same availability rules as MyHousingDetail's download list, counted not re-rendered.
  const unlockedCount = applications!.reduce((count, application) => {
    let n = application.status !== "draft" ? 1 : 0; // acknowledgement
    const bookingRow = bookingByApplicationId.get(application.id);
    if (bookingRow) n += 1; // booking confirmation
    if (bookingRow?.attempt.status === "success") n += 1; // payment receipt
    return count + n;
  }, 0);

  const alerts: Alert[] = [];
  for (const row of ledger!) {
    for (const due of row.dues) {
      const outstanding = outstandingBalance(due);
      if (outstanding <= 0) continue;
      const days = daysUntilDue(due.dueDate);
      const caseId = row.application?.id;
      if (!caseId) continue;
      if (days < 0) {
        alerts.push({
          id: `due-overdue-${due.id}`,
          tone: "overdue",
          title: `${formatRupeesCompact(outstanding)} overdue`,
          description: `Booking ${row.booking.id} — was due ${format(balanceDueDate(row.booking), "d MMM yyyy")}.`,
          href: `/portal/my-housing/${caseId}`,
        });
      } else if (days <= 7) {
        alerts.push({
          id: `due-soon-${due.id}`,
          tone: "action-needed",
          title: `${formatRupeesCompact(outstanding)} due in ${days} day${days === 1 ? "" : "s"}`,
          description: `Booking ${row.booking.id} — due ${format(balanceDueDate(row.booking), "d MMM yyyy")}.`,
          href: `/portal/my-housing/${caseId}`,
        });
      }
    }
  }
  for (const application of applications!) {
    if (application.status === "clarification-requested") {
      alerts.push({
        id: `clarification-${application.id}`,
        tone: "action-needed",
        title: "Clarification requested",
        description: `Application ${application.id} needs a response — contact Citizen Support.`,
        href: `/portal/my-housing/${application.id}`,
      });
    }
  }
  for (const row of cancellations!) {
    if (row.request.status === "sent-back") {
      alerts.push({
        id: `cancellation-${row.request.id}`,
        tone: "action-needed",
        title: "Cancellation request sent back",
        description: `Request ${row.request.id} needs your attention.`,
        href: "/portal/applications",
      });
    }
  }
  for (const request of nocRequests!) {
    if (request.status === "sent-back" || request.status === "on-hold") {
      alerts.push({
        id: `noc-${request.id}`,
        tone: "action-needed",
        title: request.status === "on-hold" ? "Loan/NOC request on hold" : "Loan/NOC request sent back",
        description: `Request ${request.id} needs your attention.`,
        href: "/portal/applications",
      });
    }
  }

  const steps: TimelineStep[] = [
    {
      id: "applied",
      title: "Application submitted",
      timestamp: format(new Date(leadApplication.createdAt), "d MMM yyyy"),
      status: leadApplication.status === "draft" ? "current" : "complete",
    },
    {
      id: "verified",
      title: "Verified by Housing Officer",
      status:
        leadApplication.status === "draft"
          ? "upcoming"
          : leadApplication.status === "approved" || leadBooking
            ? "complete"
            : "current",
    },
    {
      id: "booked",
      title: "Booking confirmed",
      timestamp: leadBooking ? format(new Date(leadBooking.bookingDate), "d MMM yyyy") : undefined,
      status: leadBooking ? "complete" : leadApplication.status === "approved" ? "current" : "upcoming",
    },
    {
      id: "paid",
      title: "Booking amount paid",
      description: leadBooking ? (leadOutstanding > 0 ? `${formatRupeesCompact(leadOutstanding)} outstanding.` : "Fully paid.") : undefined,
      status: leadBooking ? (leadOutstanding > 0 ? "current" : "complete") : "upcoming",
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        description={`Citizen ID ${citizenId} — personal status, balances, and alerts across all your housing cases.`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/portal/my-housing">View all cases</Link>
            </Button>
            <Button asChild>
              <Link to="/portal/inventory">Browse homes</Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Active cases"
          value={applications!.length}
          sublabel={`${bookings!.length} confirmed booking${bookings!.length === 1 ? "" : "s"}`}
          icon={HomeIcon}
          href="/portal/my-housing"
        />
        <KpiCard
          label="Amount paid"
          value={formatRupeesCompact(totals.paid)}
          sublabel="Across all bookings"
          icon={IndianRupee}
        />
        <KpiCard
          label="Balance outstanding"
          value={formatRupeesCompact(totals.outstanding)}
          sublabel={totals.outstanding > 0 ? "Pay before the due date" : "Nothing pending"}
          icon={totals.outstanding > 0 ? AlertTriangle : IndianRupee}
        />
        <KpiCard
          label="Documents unlocked"
          value={unlockedCount}
          sublabel="Released across your cases"
          icon={Unlock}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Status timeline</CardTitle>
            <CardDescription>
              Your most active case — {leadApplication.id}
              {leadBooking ? ` · Booking ${leadBooking.id}` : ""}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Timeline steps={steps} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert aria-hidden className="size-4" /> Alerts
            </CardTitle>
            <CardDescription>Action items from your own records only.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {alerts.length === 0 ? (
              <EmptyState icon={Lock} title="No alerts" description="You're all caught up." className="py-8" />
            ) : (
              alerts.map((alert) => (
                <Link
                  key={alert.id}
                  to={alert.href}
                  className="flex items-start gap-2.5 rounded-md border border-border p-3 text-sm transition-colors hover:bg-muted"
                >
                  {alert.tone === "overdue" ? (
                    <Ban aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
                  ) : (
                    <FileWarning aria-hidden className="mt-0.5 size-4 shrink-0 text-badge-approve" />
                  )}
                  <span>
                    <span className="block font-medium">{alert.title}</span>
                    <span className="block text-xs text-muted-foreground">{alert.description}</span>
                  </span>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
