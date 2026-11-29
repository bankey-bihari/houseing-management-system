import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { CheckCircle2, Printer, ShieldOff, UserSearch } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { useCanAct } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { applicationsGateway } from "../mocks/gateway";
import { REQUIRED_DOCUMENT_TYPES } from "../mocks/fixtures";
import { applicantFieldsSchema, APPLICANT_FIELDS_EMPTY_DEFAULTS, ApplicantFormFields } from "../components/ApplicantFormFields";
import type { Application, Citizen } from "@/domain/types";

const quickRegisterSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  mobile: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit mobile number"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
});
type QuickRegisterValues = z.infer<typeof quickRegisterSchema>;

const assistedFormSchema = applicantFieldsSchema.extend({
  nomineeName: z.string().optional(),
  nomineeRelation: z.string().optional(),
  informationTrue: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  noOtherActiveApplication: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  termsAccepted: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  operatorRemarks: z.string().optional(),
});
type AssistedFormValues = z.infer<typeof assistedFormSchema>;

/** Stage 1 — F07-002's citizen lookup/registration handoff: search by mobile, or quick-register on the spot if no match. */
function CitizenLookup({ onResolved }: { onResolved: (citizen: Citizen) => void }) {
  const [mobile, setMobile] = useState("");
  const [searched, setSearched] = useState<{ mobile: string; match?: Citizen } | null>(null);
  const { data: citizens, isLoading } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list });

  const registerForm = useForm<QuickRegisterValues>({
    resolver: zodResolver(quickRegisterSchema),
    defaultValues: { fullName: "", mobile: "", email: "" },
  });

  const registerMutation = useMutation({
    mutationFn: citizensGateway.register,
    onSuccess: ({ citizen }) => {
      toast.success(`Citizen registered — ${citizen.id}`);
      onResolved(citizen);
    },
  });

  function handleSearch() {
    const match = citizens?.find((c) => c.mobile === mobile);
    setSearched({ mobile, match });
    if (!match) registerForm.reset({ fullName: "", mobile, email: "" });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>1. Find or Register Citizen</CardTitle>
        <CardDescription>Search by the citizen's mobile number to locate an existing profile, or register them on the spot.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label className="text-sm font-medium">Mobile Number</label>
            <Input
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                setSearched(null);
              }}
              placeholder="10-digit mobile number"
              maxLength={10}
            />
          </div>
          <Button type="button" disabled={mobile.length < 10 || isLoading} onClick={handleSearch}>
            <UserSearch className="size-4" />
            Search
          </Button>
        </div>

        {searched?.match ? (
          <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">{searched.match.name}</p>
              <p className="text-sm text-muted-foreground">{searched.match.mobile} · {searched.match.id}</p>
            </div>
            <Button type="button" onClick={() => onResolved(searched.match!)}>
              Use This Citizen →
            </Button>
          </div>
        ) : searched && !searched.match ? (
          <Form {...registerForm}>
            <form
              onSubmit={registerForm.handleSubmit((values) =>
                registerMutation.mutate({ name: values.fullName, mobile: values.mobile, email: values.email || undefined }),
              )}
              className="flex flex-col gap-4 rounded-lg border border-dashed border-border p-4"
            >
              <p className="text-sm text-muted-foreground">
                No citizen found for <span className="font-medium text-foreground">{searched.mobile}</span> — register them now.
              </p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={registerForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="mobile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mobile Number</FormLabel>
                      <FormControl>
                        <Input {...field} readOnly />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email (optional)</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div>
                <Button type="submit" disabled={registerMutation.isPending}>
                  {registerMutation.isPending ? "Registering…" : "Register & Continue →"}
                </Button>
              </div>
            </form>
          </Form>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Stage 2 — unit + applicant details + documents + declarations, mounted fresh per resolved citizen (key={citizen.id} from the parent) so defaults always match the citizen in hand. */
function AssistedEntryForm({
  citizen,
  onChangeCitizen,
  onSubmitted,
}: {
  citizen: Citizen;
  onChangeCitizen: () => void;
  onSubmitted: (application: Application) => void;
}) {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const [unitId, setUnitId] = useState<string>("");
  const [docFiles, setDocFiles] = useState<Record<string, UploadedFile[]>>({});

  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });
  const availableUnits = (units ?? []).filter((u) => u.status === "available");

  const form = useForm<AssistedFormValues>({
    resolver: zodResolver(assistedFormSchema),
    defaultValues: {
      ...APPLICANT_FIELDS_EMPTY_DEFAULTS,
      fullName: citizen.name,
      guardianName: citizen.guardianName ?? "",
      dob: citizen.dob ? new Date(citizen.dob) : undefined,
      gender: citizen.gender ?? "",
      mobile: citizen.mobile,
      email: citizen.email ?? "",
      aadhaar: citizen.aadhaar ?? "",
      pan: citizen.pan ?? "",
      addressLine1: citizen.address?.line1 ?? "",
      addressLine2: citizen.address?.line2 ?? "",
      city: citizen.address?.city ?? "",
      state: citizen.address?.state ?? "",
      pincode: citizen.address?.pincode ?? "",
      nomineeName: "",
      nomineeRelation: "",
      informationTrue: false,
      noOtherActiveApplication: false,
      termsAccepted: false,
      operatorRemarks: "",
    },
  });

  const submitMutation = useMutation({
    mutationFn: (values: AssistedFormValues) =>
      applicationsGateway.createAssisted({
        citizenId: citizen.id,
        unitId,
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
        nominee: values.nomineeName ? { name: values.nomineeName, relation: values.nomineeRelation ?? "" } : undefined,
        declarations: {
          informationTrue: values.informationTrue,
          noOtherActiveApplication: values.noOtherActiveApplication,
          termsAccepted: values.termsAccepted,
        },
        documentTypesWithFiles: Object.keys(docFiles).filter((type) => (docFiles[type]?.length ?? 0) > 0),
        enteredBy: identity.label,
        operatorRemarks: values.operatorRemarks || undefined,
      }),
    onSuccess: (application) => {
      queryClient.invalidateQueries({ queryKey: ["applications"] });
      toast.success(`Application ${application.id} submitted and approved`);
      onSubmitted(application);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  return (
    <Form {...form}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit((values) => submitMutation.mutate(values))();
        }}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Citizen</p>
            <p className="font-medium">{citizen.name} · {citizen.mobile} · {citizen.id}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onChangeCitizen}>
            Change Citizen
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>2. Select Unit</CardTitle>
            <CardDescription>Only published, available units can be assisted-booked.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingUnits ? (
              <Skeleton className="h-9 w-full max-w-sm" />
            ) : (
              <Select value={unitId} onValueChange={setUnitId}>
                <SelectTrigger className="w-full max-w-sm">
                  <SelectValue placeholder="Select an available unit" />
                </SelectTrigger>
                <SelectContent>
                  {availableUnits.map((unit) => {
                    const project = projects?.find((p) => p.id === unit.projectId);
                    return (
                      <SelectItem key={unit.id} value={unit.id}>
                        {unit.unitNo} — {project?.name ?? unit.projectId}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            )}
          </CardContent>
        </Card>

        <ApplicantFormFields control={form.control} applicantTitle="3. Applicant Details" addressTitle="4. Address" />

        <Card>
          <CardHeader>
            <CardTitle>5. Nominee Details</CardTitle>
            <CardDescription>Optional.</CardDescription>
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
            <CardTitle>6. Scanned Document Checklist</CardTitle>
            <CardDescription>Attach the scans supplied by the citizen — prototype only, nothing is actually stored.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {REQUIRED_DOCUMENT_TYPES.map((doc) => (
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>7. Declarations & Operator Remarks</CardTitle>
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
                      Citizen declares the information provided is true and correct to the best of their knowledge.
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
                      Citizen confirms no other active BDA housing application or booking.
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
                      Citizen accepts the BDA housing scheme terms &amp; conditions.
                    </FormLabel>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="operatorRemarks"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Operator Remarks (optional)</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any notes for the verification officer…" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <p className="text-xs text-muted-foreground">
              Entering officer: <span className="font-medium text-foreground">{identity.label}</span> — recorded automatically against this application.
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-end border-t border-border pt-6">
          <Button type="submit" disabled={!unitId || submitMutation.isPending}>
            {submitMutation.isPending ? "Submitting…" : "Submit Application"}
          </Button>
        </div>
      </form>
    </Form>
  );
}

/** Stage 3 — post-submit acknowledgement, printable. */
function Acknowledgement({ application, citizen, onNewEntry }: { application: Application; citizen: Citizen; onNewEntry: () => void }) {
  const { data: units } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const unit = units?.find((u) => u.id === application.unitId);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-badge-full" />
          <CardTitle>Application Submitted</CardTitle>
        </div>
        <CardDescription>Hand the citizen a printed copy of this acknowledgement for their records.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Application No.</dt>
            <dd className="font-medium">{application.id}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd>
              <Badge variant="create">Approved</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Citizen</dt>
            <dd className="font-medium">{citizen.name} ({citizen.mobile})</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Unit</dt>
            <dd className="font-medium">{unit?.unitNo ?? application.unitId}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Channel</dt>
            <dd className="font-medium">Officer-Assisted</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Entered By</dt>
            <dd className="font-medium">{application.enteredBy ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Submitted On</dt>
            <dd className="font-medium">{format(new Date(application.updatedAt), "d MMM yyyy, h:mm a")}</dd>
          </div>
        </dl>
        {application.operatorRemarks ? (
          <div>
            <dt className="text-xs text-muted-foreground">Operator Remarks</dt>
            <dd className="text-sm">{application.operatorRemarks}</dd>
          </div>
        ) : null}
        <div className="flex gap-2 border-t border-border pt-4 print:hidden">
          <Button onClick={() => window.print()}>
            <Printer className="size-4" />
            Print Acknowledgement
          </Button>
          <Button variant="outline" onClick={onNewEntry}>
            New Assisted Entry
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** F07-002 — Officer-Assisted Application Entry: citizen lookup/registration handoff, applicant capture, document checklist, and a printable acknowledgement, routed through the same approval path as an online application. */
export function AssistedApplicationEntry() {
  const canEnter = useCanAct("07", ["F"]);
  const [citizen, setCitizen] = useState<Citizen | null>(null);
  const [submittedApplication, setSubmittedApplication] = useState<Application | null>(null);

  if (!canEnter) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Officer entry only"
          description="Assisted application entry is available to the Housing/Estate Officer identity — switch identities to view this screen."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Officer-Assisted Application Entry"
        description="Enter a housing application on a citizen's behalf, from lookup through printed acknowledgement — F07-002."
      />
      {submittedApplication && citizen ? (
        <Acknowledgement
          application={submittedApplication}
          citizen={citizen}
          onNewEntry={() => {
            setSubmittedApplication(null);
            setCitizen(null);
          }}
        />
      ) : citizen ? (
        <AssistedEntryForm
          key={citizen.id}
          citizen={citizen}
          onChangeCitizen={() => setCitizen(null)}
          onSubmitted={setSubmittedApplication}
        />
      ) : (
        <CitizenLookup onResolved={setCitizen} />
      )}
    </PageContainer>
  );
}
