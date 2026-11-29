import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { CircleCheck, CircleDashed, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { applicationsGateway } from "../mocks/gateway";
import { BookingWizardLayout } from "../components/BookingWizardLayout";

function EditLink({ to }: { to: string }) {
  return (
    <Button asChild variant="link" size="sm" className="h-auto p-0">
      <Link to={to}>Edit</Link>
    </Button>
  );
}

function Field({ label, value, className }: { label: string; value?: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value || "—"}</dd>
    </div>
  );
}

function DeclarationRow({ ok, label }: { ok: boolean; label: string }) {
  const Icon = ok ? CircleCheck : CircleDashed;
  return (
    <p className={cn("flex items-center gap-2", !ok && "text-muted-foreground")}>
      <Icon aria-hidden className={cn("size-4 shrink-0", ok ? "text-badge-full" : "text-muted-foreground")} />
      {label}
    </p>
  );
}

/** F07-001 — Online Application Submission: Review & Confirm (wizard step 3). */
export function ReviewStep() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", "draft", identity.citizenId, unitId],
    queryFn: () => applicationsGateway.getOrCreateDraft(identity.citizenId!, unitId!),
    enabled: !!identity.citizenId && !!unitId,
  });

  const submitMutation = useMutation({
    mutationFn: () => applicationsGateway.submit(application!.id),
    onSuccess: (updated) => {
      queryClient.setQueryData(["applications", "draft", identity.citizenId, unitId], updated);
      toast.success("Application approved — continue to payment");
      navigate(`/portal/applications/new/${unitId}/payment`);
    },
  });

  // Already submitted (approved/rejected/etc.) — nothing left to review here,
  // send them on to wherever that status actually belongs.
  useEffect(() => {
    if (application && application.status !== "draft" && !submitMutation.isPending) {
      navigate(`/portal/applications/new/${unitId}/payment`, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application?.status, unitId]);

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen applicant view"
          description="The application wizard is completed by the logged-in citizen — switch to the Citizen identity to view this step."
        />
      </PageContainer>
    );
  }

  if (loadingUnit || loadingApplication || !unit || !application || application.status !== "draft") {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const editHref = `/portal/applications/new/${unitId}/applicant-details`;
  const applicant = application.applicant;

  async function handleSubmit() {
    await submitMutation.mutateAsync();
  }

  return (
    <BookingWizardLayout currentStep={3} unit={unit} project={project} applicationId={application.id}>
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Booking Type</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">
              {application.financingMode === "home-loan" ? "Home Loan Booking" : "Regular Booking"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>2. Applicant Details</CardTitle>
            <EditLink to={editHref} />
          </CardHeader>
          <CardContent>
            {applicant ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <Field label="Full Name" value={applicant.fullName} />
                <Field label="Father's / Spouse's Name" value={applicant.guardianName} />
                <Field label="Date of Birth" value={applicant.dob ? format(new Date(applicant.dob), "d MMM yyyy") : undefined} />
                <Field label="Gender" value={applicant.gender} className="capitalize" />
                <Field label="Mobile Number" value={applicant.mobile} />
                <Field label="Email" value={applicant.email} />
                <Field label="Aadhaar Number" value={applicant.aadhaar} />
                <Field label="PAN Number" value={applicant.pan} />
                <Field
                  label="Address"
                  className="sm:col-span-2"
                  value={[
                    applicant.address.line1,
                    applicant.address.line2,
                    applicant.address.city,
                    applicant.address.state,
                    applicant.address.pincode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                />
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Not filled in yet.</p>
            )}
          </CardContent>
        </Card>

        {application.nominee ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>3. Nominee Details</CardTitle>
              <EditLink to={editHref} />
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                <Field label="Name" value={application.nominee.name} />
                <Field label="Relationship" value={application.nominee.relation} />
              </dl>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>4. Required Documents</CardTitle>
            <EditLink to={editHref} />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {application.documents.map((doc) => (
              <div key={doc.type} className="flex items-center justify-between gap-4 text-sm">
                <span>
                  {doc.label}
                  {doc.required ? <span className="text-destructive"> *</span> : null}
                </span>
                <Badge variant={doc.status === "uploaded" ? "create" : "outline"} className="shrink-0">
                  {doc.status === "uploaded" ? (doc.fileName ?? "Uploaded") : "Pending"}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>5. Declarations & Terms</CardTitle>
            <EditLink to={editHref} />
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <DeclarationRow ok={application.declarations.informationTrue} label="Information provided is true and correct." />
            <DeclarationRow
              ok={application.declarations.noOtherActiveApplication}
              label="No other active application or booking."
            />
            <DeclarationRow ok={application.declarations.termsAccepted} label="Terms & conditions accepted." />
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Button asChild variant="outline" type="button">
            <Link to={editHref}>← Back</Link>
          </Button>
          <Button onClick={handleSubmit} disabled={submitMutation.isPending}>
            {submitMutation.isPending ? "Submitting…" : "Submit & Proceed to Payment →"}
          </Button>
        </div>
      </div>
    </BookingWizardLayout>
  );
}
