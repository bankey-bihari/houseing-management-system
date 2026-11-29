import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Progress } from "@/shared/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { applicationsGateway } from "../mocks/gateway";
import { BookingWizardLayout } from "../components/BookingWizardLayout";
import { applicantFieldsSchema, APPLICANT_FIELDS_EMPTY_DEFAULTS, ApplicantFormFields } from "../components/ApplicantFormFields";
import type { Application } from "@/domain/types";

const formSchema = applicantFieldsSchema.extend({
  nomineeName: z.string().optional(),
  nomineeRelation: z.string().optional(),
  informationTrue: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  noOtherActiveApplication: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  termsAccepted: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
});

type FormValues = z.infer<typeof formSchema>;

// Static, always-defined shape — every field has a real value from the very
// first render, so later hydration from citizen/application data is always a
// controlled -> controlled update (never undefined -> defined).
const EMPTY_DEFAULTS: FormValues = {
  ...APPLICANT_FIELDS_EMPTY_DEFAULTS,
  nomineeName: "",
  nomineeRelation: "",
  informationTrue: false,
  noOtherActiveApplication: false,
  termsAccepted: false,
};

/** F07-001 — Online Application Submission: Applicant Details (wizard step 2). */
export function ApplicantDetailsStep() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [docFiles, setDocFiles] = useState<Record<string, UploadedFile[]>>({});
  const [isSavingDraft, setIsSavingDraft] = useState(false);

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
  const { data: citizen, isLoading: loadingCitizen } = useQuery({
    queryKey: ["citizens", identity.citizenId],
    queryFn: () => citizensGateway.get(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", "draft", identity.citizenId, unitId],
    queryFn: () => applicationsGateway.getOrCreateDraft(identity.citizenId!, unitId!),
    enabled: !!identity.citizenId && !!unitId,
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Application>) => applicationsGateway.update(application!.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(["applications", "draft", identity.citizenId, unitId], updated);
    },
  });

  const defaultValues = useMemo<FormValues | undefined>(() => {
    if (!citizen || !application) return undefined;
    const a = application.applicant;
    return {
      fullName: a?.fullName ?? citizen.name,
      guardianName: a?.guardianName ?? citizen.guardianName ?? "",
      dob: a?.dob ? new Date(a.dob) : citizen.dob ? new Date(citizen.dob) : undefined,
      gender: a?.gender ?? citizen.gender ?? "",
      mobile: a?.mobile ?? citizen.mobile,
      email: a?.email ?? citizen.email ?? "",
      aadhaar: a?.aadhaar ?? citizen.aadhaar ?? "",
      pan: a?.pan ?? citizen.pan ?? "",
      addressLine1: a?.address?.line1 ?? citizen.address?.line1 ?? "",
      addressLine2: a?.address?.line2 ?? citizen.address?.line2 ?? "",
      city: a?.address?.city ?? citizen.address?.city ?? "",
      state: a?.address?.state ?? citizen.address?.state ?? "",
      pincode: a?.address?.pincode ?? citizen.address?.pincode ?? "",
      nomineeName: application.nominee?.name ?? "",
      nomineeRelation: application.nominee?.relation ?? "",
      informationTrue: application.declarations.informationTrue,
      noOtherActiveApplication: application.declarations.noOtherActiveApplication,
      termsAccepted: application.declarations.termsAccepted,
    };
  }, [citizen, application]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: defaultValues,
  });

  useEffect(() => {
    if (!application) return;
    const seeded: Record<string, UploadedFile[]> = {};
    for (const doc of application.documents) {
      if (doc.status === "uploaded" && doc.fileName) {
        seeded[doc.type] = [{ id: doc.type, name: doc.fileName, size: 0 }];
      }
    }
    setDocFiles(seeded);
    // Only re-seed when a *different* draft loads — otherwise this would
    // clobber files the citizen is actively adding/removing this session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application?.id]);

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

  if (loadingUnit || loadingCitizen || loadingApplication || !unit || !citizen || !application || !defaultValues) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const requiredDocs = application.documents.filter((d) => d.required);
  const uploadedRequiredCount = requiredDocs.filter((d) => (docFiles[d.type]?.length ?? 0) > 0).length;
  const watched = form.watch();
  const checklist = [
    Boolean(watched.fullName),
    Boolean(watched.addressLine1 && watched.city && watched.state && watched.pincode),
    Boolean(watched.aadhaar),
    Boolean(watched.pan),
    ...requiredDocs.map((d) => (docFiles[d.type]?.length ?? 0) > 0),
    watched.informationTrue,
    watched.noOtherActiveApplication,
    watched.termsAccepted,
  ];
  const completeness = Math.round((checklist.filter(Boolean).length / checklist.length) * 100);

  function buildPatch(values: FormValues): Partial<Application> {
    return {
      applicant: {
        fullName: values.fullName,
        guardianName: values.guardianName || undefined,
        dob: values.dob ? format(values.dob, "yyyy-MM-dd") : undefined,
        gender: values.gender || undefined,
        mobile: values.mobile,
        email: values.email || undefined,
        aadhaar: values.aadhaar || undefined,
        pan: values.pan || undefined,
        address: {
          line1: values.addressLine1,
          line2: values.addressLine2 || undefined,
          city: values.city,
          state: values.state,
          pincode: values.pincode,
        },
      },
      nominee: values.nomineeName
        ? { name: values.nomineeName, relation: values.nomineeRelation ?? "" }
        : undefined,
      documents: application!.documents.map((d) => ({
        ...d,
        status: (docFiles[d.type]?.length ?? 0) > 0 ? "uploaded" : "pending",
        fileName: docFiles[d.type]?.[0]?.name,
      })),
      declarations: {
        informationTrue: values.informationTrue,
        noOtherActiveApplication: values.noOtherActiveApplication,
        termsAccepted: values.termsAccepted,
      },
    };
  }

  // Client-showcase prototype — Continue always advances to Review regardless
  // of missing fields/documents/declarations, so a live walkthrough never
  // gets stuck on validation. Saves whatever is currently filled in as-is.
  async function handleContinue() {
    await updateMutation.mutateAsync(buildPatch(form.getValues()));
    toast.success("Applicant details saved");
    navigate(`/portal/applications/new/${unitId}/review`);
  }

  // Draft save skips document/declaration validation on purpose — it's meant
  // to let the citizen bank partial progress and come back later, unlike
  // Continue which must fully qualify for the next step.
  async function onSaveDraft() {
    setIsSavingDraft(true);
    try {
      await updateMutation.mutateAsync(buildPatch(form.getValues()));
      toast.success("Draft saved");
    } finally {
      setIsSavingDraft(false);
    }
  }

  return (
    <BookingWizardLayout currentStep={2} unit={unit} project={project} applicationId={application.id}>
      <Form {...form}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleContinue();
          }}
          className="flex flex-col gap-6"
        >
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Application Completeness</CardTitle>
                <span className="text-sm font-medium text-primary">{completeness}%</span>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={completeness} />
            </CardContent>
          </Card>

          <ApplicantFormFields
            control={form.control}
            lockVerifiedFields
            applicantTitle="1. Applicant Details"
            applicantDescription="Prefilled from your verified profile — update anything that's changed."
            addressTitle="2. Address"
          />

          <Card>
            <CardHeader>
              <CardTitle>3. Nominee Details</CardTitle>
              <CardDescription>Optional — you can add or change this later.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="nomineeName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nominee Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="nomineeRelation"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Relationship</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>4. Required Documents</CardTitle>
              <CardDescription>Upload clear scans or photos — prototype only, nothing is actually stored.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {application.documents.map((doc) => (
                <div key={doc.type} className="flex flex-col gap-2">
                  <p className="text-sm font-medium">
                    {doc.label}
                    {doc.required ? <span className="text-destructive"> *</span> : (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
                    )}
                  </p>
                  <FileUpload
                    files={docFiles[doc.type] ?? []}
                    onChange={(files) => setDocFiles((prev) => ({ ...prev, [doc.type]: files.slice(-1) }))}
                    multiple={false}
                    accept="image/*,.pdf"
                  />
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                {uploadedRequiredCount} of {requiredDocs.length} required documents uploaded.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>5. Declarations & Terms</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="informationTrue"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-2.5">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="flex flex-col gap-1">
                      <FormLabel className="font-normal">
                        I declare that the information provided above is true and correct to the best of my knowledge.
                      </FormLabel>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="noOtherActiveApplication"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-2.5">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="flex flex-col gap-1">
                      <FormLabel className="font-normal">
                        I confirm I do not hold another active BDA housing application or booking.
                      </FormLabel>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="termsAccepted"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-2.5">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="flex flex-col gap-1">
                      <FormLabel className="font-normal">
                        I accept the BDA housing scheme{" "}
                        <span className="text-primary underline underline-offset-2">terms & conditions</span>.
                      </FormLabel>
                      <FormMessage />
                    </div>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
            <Button asChild variant="outline" type="button">
              <Link to={`/portal/units/${unitId}`}>← Back</Link>
            </Button>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="secondary"
                disabled={isSavingDraft}
                onClick={onSaveDraft}
              >
                {isSavingDraft ? "Saving draft…" : "Save as Draft"}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Saving…" : "Continue →"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </BookingWizardLayout>
  );
}
