import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, CheckCircle2, FileQuestion, XCircle } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { possessionGateway, READINESS_CHECKLIST_ITEMS } from "../mocks/gateway";

const handoverSchema = z.object({
  possessionDate: z.string().optional(),
  remarks: z.string().optional(),
});

type FormValues = z.infer<typeof handoverSchema>;

/** F09-004 — Possession Handover: readiness checklist, possession letter preview/issue, and handover date + acknowledgement capture for a registration-completed case. */
export function PossessionHandover() {
  const { caseId } = useParams<{ caseId: string }>();
  const queryClient = useQueryClient();
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [ackFiles, setAckFiles] = useState<UploadedFile[]>([]);

  const { data: caseData, isLoading: loadingCase } = useQuery({
    queryKey: ["possession", "case", caseId],
    queryFn: () => possessionGateway.getCase(caseId!),
    enabled: !!caseId,
  });
  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", caseData?.booking.unitId],
    queryFn: () => unitsGateway.get(caseData!.booking.unitId),
    enabled: !!caseData,
  });

  const record = caseData?.record;
  const registration = caseData?.registration;
  const isCompleted = record?.status === "completed";
  const isLetterIssued = !!record?.possessionLetterNumber;

  useEffect(() => {
    setChecklist(record?.readinessChecklist ?? {});
  }, [record?.readinessChecklist]);

  useEffect(() => {
    if (record?.acknowledgementUrl) {
      setAckFiles([{ id: record.acknowledgementUrl, name: "handover-acknowledgement.pdf", size: 0 }]);
    }
  }, [record?.acknowledgementUrl]);

  const defaultValues = useMemo<FormValues>(
    () => ({
      possessionDate: record?.possessionDate?.slice(0, 10) ?? "",
      remarks: record?.remarks ?? "",
    }),
    [record],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(handoverSchema),
    values: defaultValues,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["possession", "case", caseId] });
    queryClient.invalidateQueries({ queryKey: ["possession", "pending-worklist"] });
  };

  const readinessAutoChecks = useMemo(
    () => [
      { label: "Full payment settled", pass: caseData?.due?.status === "settled" },
      { label: "Registration completed", pass: registration?.status === "completed" },
      { label: "Registered deed on file", pass: !!registration?.registeredDeedUrl },
    ],
    [caseData?.due, registration],
  );
  const isReadinessComplete =
    readinessAutoChecks.every((c) => c.pass) && READINESS_CHECKLIST_ITEMS.every((item) => checklist[item.id]);

  const saveReadinessMutation = useMutation({
    mutationFn: () => possessionGateway.saveReadiness(caseId!, registration!.id, checklist),
    onSuccess: () => {
      invalidate();
      toast.success("Readiness checklist saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const issueLetterMutation = useMutation({
    mutationFn: () => possessionGateway.issueLetter(record!.id),
    onSuccess: () => {
      invalidate();
      toast.success("Possession letter issued");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveHandoverMutation = useMutation({
    mutationFn: (values: FormValues) =>
      possessionGateway.saveHandover(record!.id, {
        possessionDate: values.possessionDate || undefined,
        acknowledgementUrl: ackFiles[0]?.id,
        remarks: values.remarks || undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast.success("Handover details saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const completeMutation = useMutation({
    mutationFn: () => possessionGateway.complete(record!.id),
    onSuccess: () => {
      invalidate();
      toast.success("Possession marked completed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isLoading = loadingCase || (!!caseData && loadingUnit);

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!caseData || !registration || registration.status !== "completed") {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Case not found"
          description={`No registration-completed case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application } = caseData;

  function onSubmitHandover(values: FormValues) {
    saveHandoverMutation.mutate(values);
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Possession Handover — ${booking.id}`}
        description="Readiness review, possession letter, and handover acknowledgement — F09-004."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="../..">
              <ArrowLeft />
              Back to Worklist
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Case Summary</CardTitle>
            <Badge variant={isCompleted ? "approve" : "create"}>
              {isCompleted ? "Possession Completed" : "Possession Pending"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
            <dt className="text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
            <dt className="text-muted-foreground">Unit</dt>
            <dd className="font-medium">{unit?.unitNo ?? booking.unitId}</dd>
            <dt className="text-muted-foreground">Registration No.</dt>
            <dd className="font-medium">{registration.registrationNumber ?? "—"}</dd>
            <dt className="text-muted-foreground">Registration Completed</dt>
            <dd className="font-medium">{registration.completedAt?.slice(0, 10) ?? "—"}</dd>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Readiness Checklist</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2 text-sm">
            {readinessAutoChecks.map((check) => (
              <li key={check.label} className="flex items-center gap-2">
                {check.pass ? (
                  <CheckCircle2 aria-hidden className="size-4 text-badge-approve" />
                ) : (
                  <XCircle aria-hidden className="size-4 text-destructive" />
                )}
                {check.label}
              </li>
            ))}
          </ul>

          <Separator />

          <ul className="flex flex-col gap-3">
            {READINESS_CHECKLIST_ITEMS.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <Checkbox
                  id={item.id}
                  checked={!!checklist[item.id]}
                  disabled={isLetterIssued}
                  onCheckedChange={(checked) => setChecklist((prev) => ({ ...prev, [item.id]: checked === true }))}
                />
                <label htmlFor={item.id} className="text-sm">
                  {item.label}
                </label>
              </li>
            ))}
          </ul>

          {!isLetterIssued && (
            <div className="flex justify-end border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={saveReadinessMutation.isPending}
                onClick={() => saveReadinessMutation.mutate()}
              >
                {saveReadinessMutation.isPending ? "Saving…" : "Save Readiness Checklist"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Possession Letter</CardTitle>
            <Badge variant={isLetterIssued ? "approve" : "outline"}>
              {isLetterIssued ? "Issued" : "Not Yet Issued"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-6">
            <div className="text-center">
              <p className="text-xs tracking-wide text-muted-foreground uppercase">Bangalore Development Authority</p>
              <h2 className="mt-1 text-lg font-semibold">Possession Letter</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {isLetterIssued
                  ? `${record!.possessionLetterNumber} · Issued ${record!.possessionLetterIssuedAt?.slice(0, 10)}`
                  : "Preview — not yet issued"}
              </p>
            </div>
            <Separator className="my-4" />
            <dl className="grid grid-cols-2 gap-y-2 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">Allottee</dt>
              <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
              <dt className="text-muted-foreground">Unit</dt>
              <dd className="font-medium">{unit?.unitNo ?? booking.unitId}</dd>
              <dt className="text-muted-foreground">Registration No.</dt>
              <dd className="col-span-3 font-medium sm:col-span-3">{registration.registrationNumber ?? "—"}</dd>
            </dl>
          </div>

          {!isLetterIssued && !isCompleted && (
            <div className="flex justify-end pt-4">
              <Button
                type="button"
                disabled={!record || !isReadinessComplete || issueLetterMutation.isPending}
                onClick={() => issueLetterMutation.mutate()}
              >
                {issueLetterMutation.isPending ? "Issuing…" : "Issue Possession Letter"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmitHandover)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Handover</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="possessionDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Handover Date</FormLabel>
                      <FormControl>
                        <Input type="date" disabled={!isLetterIssued || isCompleted} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Signed Acknowledgement</p>
                {isCompleted || !isLetterIssued ? (
                  ackFiles.length > 0 ? (
                    <p className="text-sm text-muted-foreground">{ackFiles[0].name}</p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {isLetterIssued ? "No acknowledgement on file." : "Issue the possession letter first."}
                    </p>
                  )
                ) : (
                  <FileUpload
                    files={ackFiles}
                    onChange={setAckFiles}
                    accept=".pdf,.jpg,.png"
                    multiple={false}
                    label="Drag & drop the signed handover acknowledgement, or click to browse"
                  />
                )}
              </div>

              <FormField
                control={form.control}
                name="remarks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Officer Remarks</FormLabel>
                    <FormControl>
                      <Textarea disabled={!isLetterIssued || isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {isCompleted ? (
            <p className="text-sm text-muted-foreground">
              Possession is completed and can no longer be revised from this screen.
            </p>
          ) : (
            <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
              <Button type="submit" variant="outline" disabled={!isLetterIssued || saveHandoverMutation.isPending}>
                {saveHandoverMutation.isPending ? "Saving…" : "Save Handover"}
              </Button>
              <Button
                type="button"
                disabled={!isLetterIssued || completeMutation.isPending}
                onClick={() => completeMutation.mutate()}
              >
                {completeMutation.isPending ? "Completing…" : "Mark Possession Completed"}
              </Button>
            </div>
          )}
        </form>
      </Form>
    </PageContainer>
  );
}
