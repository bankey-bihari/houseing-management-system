import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { CheckCircle2, Printer, ShieldOff, TriangleAlert, UserSearch } from "lucide-react";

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
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";

import { bookingsGateway } from "@/modules/07-application-first-come-booking/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { nocRequestsGateway } from "../mocks/gateway";
import { REQUIRED_NOC_DOCUMENT_TYPES } from "../mocks/fixtures";
import type { Citizen, NocRequest } from "@/domain/types";

const formSchema = z.object({
  bankName: z.string().min(1, "Bank name is required"),
  loanRef: z.string().optional(),
  remarks: z.string().optional(),
});
type FormValues = z.infer<typeof formSchema>;

/** Stage 1, officer path only — locate the citizen whose booking the NOC request is being raised against. */
function CitizenLookup({ onResolved }: { onResolved: (citizen: Citizen) => void }) {
  const [mobile, setMobile] = useState("");
  const [searched, setSearched] = useState<{ mobile: string; match?: Citizen } | null>(null);
  const { data: citizens, isLoading } = useQuery({ queryKey: ["citizens"], queryFn: citizensGateway.list });

  function handleSearch() {
    setSearched({ mobile, match: citizens?.find((c) => c.mobile === mobile) });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>1. Find Citizen</CardTitle>
        <CardDescription>Search by the citizen's mobile number to locate their profile and eligible bookings.</CardDescription>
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
          <p className="text-sm text-muted-foreground">
            No citizen found for <span className="font-medium text-foreground">{searched.mobile}</span> — the citizen must already be registered with a confirmed booking before an NOC request can be raised.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Stage 2 — booking/allotment linkage, bank & loan particulars, applicant/property particulars, and documents. Shared by both entry paths; the only difference is `channel`/`enteredBy`. */
function NocCaptureForm({
  citizen,
  channel,
  enteredBy,
  onChangeCitizen,
  onSubmitted,
}: {
  citizen: Citizen;
  channel: "online" | "officer-assisted";
  enteredBy?: string;
  onChangeCitizen?: () => void;
  onSubmitted: (request: NocRequest) => void;
}) {
  const queryClient = useQueryClient();
  const [bookingId, setBookingId] = useState<string>("");
  const [docFiles, setDocFiles] = useState<Record<string, UploadedFile[]>>({});
  const [draftId, setDraftId] = useState<string | undefined>(undefined);
  const [isSavingDraft, setIsSavingDraft] = useState(false);

  const { data: bookingRows, isLoading: loadingBookings } = useQuery({
    queryKey: ["bookings", "byCitizen", citizen.id],
    queryFn: () => bookingsGateway.listByCitizen(citizen.id),
  });
  const eligibleBookings = (bookingRows ?? [])
    .map((row) => row.booking)
    .filter((booking) => booking.status === "confirmed");

  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });
  const selectedBooking = eligibleBookings.find((b) => b.id === bookingId);
  const selectedUnit = selectedBooking ? units?.find((u) => u.id === selectedBooking.unitId) : undefined;
  const selectedProject = selectedUnit ? projects?.find((p) => p.id === selectedUnit.projectId) : undefined;

  const { data: existingCasesForBooking } = useQuery({
    queryKey: ["nocRequests", "byBooking", bookingId],
    queryFn: () => nocRequestsGateway.listByBooking(bookingId),
    enabled: !!bookingId,
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { bankName: "", loanRef: "", remarks: "" },
  });

  function buildDraftInput(values: FormValues) {
    return {
      id: draftId,
      bookingId,
      citizenId: citizen.id,
      channel,
      bankName: values.bankName,
      loanRef: values.loanRef || undefined,
      documentTypesWithFiles: Object.keys(docFiles).filter((type) => (docFiles[type]?.length ?? 0) > 0),
      enteredBy,
      remarks: values.remarks || undefined,
    };
  }

  const draftMutation = useMutation({
    mutationFn: (values: FormValues) => nocRequestsGateway.saveDraft(buildDraftInput(values)),
    onSuccess: (request) => {
      setDraftId(request.id);
      queryClient.invalidateQueries({ queryKey: ["nocRequests"] });
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const draft = await nocRequestsGateway.saveDraft(buildDraftInput(values));
      setDraftId(draft.id);
      return nocRequestsGateway.submit(draft.id, enteredBy ?? citizen.name);
    },
    onSuccess: (request) => {
      queryClient.invalidateQueries({ queryKey: ["nocRequests"] });
      toast.success(`NOC request ${request.id} submitted`);
      onSubmitted(request);
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  async function onSaveDraft() {
    setIsSavingDraft(true);
    try {
      await draftMutation.mutateAsync(form.getValues());
      toast.success("Draft saved");
    } finally {
      setIsSavingDraft(false);
    }
  }

  const requiredDocs = REQUIRED_NOC_DOCUMENT_TYPES.filter((d) => d.required);
  const uploadedRequiredCount = requiredDocs.filter((d) => (docFiles[d.type]?.length ?? 0) > 0).length;
  const activeDuplicates = (existingCasesForBooking ?? []).filter(
    (r) => r.id !== draftId && !["withdrawn", "rejected"].includes(r.status),
  );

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
            <p className="text-sm text-muted-foreground">Applicant</p>
            <p className="font-medium">{citizen.name} · {citizen.mobile} · {citizen.id}</p>
          </div>
          {onChangeCitizen ? (
            <Button type="button" variant="outline" size="sm" onClick={onChangeCitizen}>
              Change Citizen
            </Button>
          ) : null}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>1. Booking / Allotment Linkage</CardTitle>
            <CardDescription>Only the citizen's confirmed bookings are eligible for an NOC request.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {loadingBookings ? (
              <Skeleton className="h-9 w-full max-w-sm" />
            ) : eligibleBookings.length === 0 ? (
              <EmptyState
                icon={TriangleAlert}
                title="No eligible booking"
                description="This citizen has no confirmed booking/allotment to link an NOC request to."
              />
            ) : (
              <Select value={bookingId} onValueChange={setBookingId}>
                <SelectTrigger className="w-full max-w-sm">
                  <SelectValue placeholder="Select a confirmed booking" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleBookings.map((booking) => {
                    const unit = units?.find((u) => u.id === booking.unitId);
                    const project = unit ? projects?.find((p) => p.id === unit.projectId) : undefined;
                    return (
                      <SelectItem key={booking.id} value={booking.id}>
                        {booking.id} — {unit?.unitNo ?? booking.unitId} ({project?.name ?? "—"})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            )}

            {selectedBooking ? (
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 rounded-lg border border-border p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Booking No.</dt>
                  <dd className="font-medium">{selectedBooking.id}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Booked On</dt>
                  <dd className="font-medium">{format(new Date(selectedBooking.bookingDate), "d MMM yyyy")}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Property (Unit)</dt>
                  <dd className="font-medium">{loadingUnits ? "…" : selectedUnit?.unitNo ?? selectedBooking.unitId}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Project</dt>
                  <dd className="font-medium">{selectedProject?.name ?? "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Applicant</dt>
                  <dd className="font-medium">{citizen.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Applicant Mobile</dt>
                  <dd className="font-medium">{citizen.mobile}</dd>
                </div>
              </dl>
            ) : null}

            {activeDuplicates.length > 0 ? (
              <div className="flex items-start gap-2 rounded-lg border border-badge-approve/40 bg-badge-approve/10 p-3 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-badge-approve" />
                <p>
                  {activeDuplicates.length === 1 ? "An active NOC case" : `${activeDuplicates.length} active NOC cases`} already
                  exist against this booking ({activeDuplicates.map((r) => r.id).join(", ")}). Submitting a request for the same
                  bank will be blocked as a duplicate.
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Bank &amp; Loan Particulars</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="bankName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Bank Name</FormLabel>
                  <FormControl>
                    <Input placeholder="e.g. State Bank of India" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="loanRef"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Loan Reference (if available)</FormLabel>
                  <FormControl>
                    <Input placeholder="Bank's sanction/loan reference no." {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Supporting Documents</CardTitle>
            <CardDescription>Upload clear scans or photos — prototype only, nothing is actually stored.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {REQUIRED_NOC_DOCUMENT_TYPES.map((doc) => (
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
            <CardTitle>4. Remarks</CardTitle>
            <CardDescription>Optional — any note for the NOC desk officer.</CardDescription>
          </CardHeader>
          <CardContent>
            <FormField
              control={form.control}
              name="remarks"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Textarea placeholder="Any notes for the NOC desk officer…" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            {enteredBy ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Entering officer: <span className="font-medium text-foreground">{enteredBy}</span> — recorded automatically against this case.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">Draft/Submitted status is tracked automatically once you save.</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button type="button" variant="secondary" disabled={!bookingId || isSavingDraft} onClick={onSaveDraft}>
              {isSavingDraft ? "Saving draft…" : "Save as Draft"}
            </Button>
            <Button type="submit" disabled={!bookingId || submitMutation.isPending}>
              {submitMutation.isPending ? "Submitting…" : "Submit Request"}
            </Button>
          </div>
        </div>
      </form>
    </Form>
  );
}

/** Stage 3 — post-submit acknowledgement, printable, with the case's history entries. */
function Acknowledgement({ request, citizen, onNewEntry }: { request: NocRequest; citizen: Citizen; onNewEntry: () => void }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CheckCircle2 className="size-5 text-badge-full" />
          <CardTitle>NOC Request Submitted</CardTitle>
        </div>
        <CardDescription>Hand the citizen a printed copy of this acknowledgement for their records.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">NOC Request No.</dt>
            <dd className="font-medium">{request.id}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd>
              <Badge variant="approve">Scrutiny Pending</Badge>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{citizen.name} ({citizen.mobile})</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Booking / Allotment</dt>
            <dd className="font-medium">{request.bookingId}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Bank</dt>
            <dd className="font-medium">{request.bankName}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Loan Reference</dt>
            <dd className="font-medium">{request.loanRef ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Channel</dt>
            <dd className="font-medium">{request.channel === "officer-assisted" ? "Officer-Assisted" : "Online"}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Submitted On</dt>
            <dd className="font-medium">{format(new Date(request.updatedAt), "d MMM yyyy, h:mm a")}</dd>
          </div>
        </dl>

        <div>
          <p className="mb-2 text-xs text-muted-foreground">Case History</p>
          <ul className="flex flex-col gap-2">
            {request.history.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                <span>{entry.action} — <span className="text-muted-foreground">{entry.actor}</span></span>
                <span className="text-xs text-muted-foreground">{format(new Date(entry.at), "d MMM yyyy, h:mm a")}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex gap-2 border-t border-border pt-4 print:hidden">
          <Button onClick={() => window.print()}>
            <Printer className="size-4" />
            Print Acknowledgement
          </Button>
          <Button variant="outline" onClick={onNewEntry}>
            New NOC Request
          </Button>
          <Button asChild variant="outline">
            <Link to="cases">View NOC Cases</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** F11-001 — NOC Request Capture: booking/allotment linkage, bank & loan particulars, applicant/property particulars, and document attachment, from either the citizen portal or officer-assisted entry. */
export function NocRequestForm() {
  const { identity } = useIdentity();
  const canAct = useCanAct("11", ["F", "C"]);
  const isCitizen = identity.kind === "citizen";

  const { data: selfCitizen, isLoading: loadingSelf } = useQuery({
    queryKey: ["citizens", identity.citizenId],
    queryFn: () => citizensGateway.get(identity.citizenId!),
    enabled: isCitizen && !!identity.citizenId,
  });

  const [officerCitizen, setOfficerCitizen] = useState<Citizen | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<NocRequest | null>(null);

  if (!canAct) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="NOC request capture not available"
          description="This identity does not have create access to Module 11 — switch to the Citizen or Housing/Estate Officer identity to raise an NOC request."
        />
      </PageContainer>
    );
  }

  const activeCitizen = isCitizen ? selfCitizen : officerCitizen;

  return (
    <PageContainer>
      <PageHeader
        title="NOC Request"
        description="Capture a bank/loan NOC request against an eligible booking or allotment — F11-001."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="cases">View NOC Cases</Link>
          </Button>
        }
      />

      {isCitizen && loadingSelf ? (
        <Skeleton className="h-96 w-full" />
      ) : submittedRequest && activeCitizen ? (
        <Acknowledgement
          request={submittedRequest}
          citizen={activeCitizen}
          onNewEntry={() => {
            setSubmittedRequest(null);
            if (!isCitizen) setOfficerCitizen(null);
          }}
        />
      ) : activeCitizen ? (
        <NocCaptureForm
          key={activeCitizen.id}
          citizen={activeCitizen}
          channel={isCitizen ? "online" : "officer-assisted"}
          enteredBy={isCitizen ? undefined : identity.label}
          onChangeCitizen={isCitizen ? undefined : () => setOfficerCitizen(null)}
          onSubmitted={setSubmittedRequest}
        />
      ) : (
        <CitizenLookup onResolved={setOfficerCitizen} />
      )}
    </PageContainer>
  );
}
