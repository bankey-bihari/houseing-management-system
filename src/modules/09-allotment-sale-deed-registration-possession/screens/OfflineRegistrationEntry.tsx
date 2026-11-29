import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, FileQuestion } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { registrationGateway } from "../mocks/gateway";

const particularsSchema = z.object({
  registrationNumber: z.string().optional(),
  registrationDate: z.string().optional(),
  documentNumber: z.string().optional(),
  bookNumber: z.string().optional(),
  sroName: z.string().optional(),
  stampDuty: z.union([z.number(), z.nan()]).optional(),
  registrationCharges: z.union([z.number(), z.nan()]).optional(),
  remarks: z.string().optional(),
});

type FormValues = z.infer<typeof particularsSchema>;

/** F09-003 — Offline Registration Entry: particulars capture and registered-deed upload for a registration-pending, approved-deed case. */
export function OfflineRegistrationEntry() {
  const { caseId } = useParams<{ caseId: string }>();
  const queryClient = useQueryClient();
  const [deedFiles, setDeedFiles] = useState<UploadedFile[]>([]);

  const { data: record, isLoading: loadingCase } = useQuery({
    queryKey: ["registration", "case", caseId],
    queryFn: () => registrationGateway.getCase(caseId!),
    enabled: !!caseId,
  });
  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", record?.booking.unitId],
    queryFn: () => unitsGateway.get(record!.booking.unitId),
    enabled: !!record,
  });

  const isCompleted = record?.record?.status === "completed";

  const defaultValues = useMemo<FormValues>(
    () => ({
      registrationNumber: record?.record?.registrationNumber ?? "",
      registrationDate: record?.record?.registrationDate?.slice(0, 10) ?? "",
      documentNumber: record?.record?.documentNumber ?? "",
      bookNumber: record?.record?.bookNumber ?? "",
      sroName: record?.record?.sroName ?? "",
      stampDuty: record?.record?.stampDuty,
      registrationCharges: record?.record?.registrationCharges,
      remarks: record?.record?.remarks ?? "",
    }),
    [record],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(particularsSchema),
    values: defaultValues,
  });

  useEffect(() => {
    if (record?.record?.registeredDeedUrl) {
      setDeedFiles([{ id: record.record.registeredDeedUrl, name: "registered-deed.pdf", size: 0 }]);
    }
  }, [record?.record?.registeredDeedUrl]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["registration", "case", caseId] });
    queryClient.invalidateQueries({ queryKey: ["registration", "pending-worklist"] });
  };

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) =>
      registrationGateway.saveParticulars(caseId!, record!.deed!.id, {
        registrationNumber: values.registrationNumber || undefined,
        registrationDate: values.registrationDate || undefined,
        documentNumber: values.documentNumber || undefined,
        bookNumber: values.bookNumber || undefined,
        sroName: values.sroName || undefined,
        stampDuty: Number.isFinite(values.stampDuty) ? values.stampDuty : undefined,
        registrationCharges: Number.isFinite(values.registrationCharges) ? values.registrationCharges : undefined,
        registeredDeedUrl: deedFiles[0]?.id,
        remarks: values.remarks || undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast.success("Registration particulars saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const completeMutation = useMutation({
    mutationFn: () => registrationGateway.complete(record!.record!.id),
    onSuccess: () => {
      invalidate();
      toast.success("Registration marked completed");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isLoading = loadingCase || (!!record && loadingUnit);
  const isSaving = saveMutation.isPending;

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record || !record.deed || record.deed.status !== "approved") {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Case not found"
          description={`No approved sale-deed case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application, deed } = record;

  function onSubmit(values: FormValues) {
    saveMutation.mutate(values);
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Offline Registration — ${booking.id}`}
        description="Registration particulars capture and registered-deed upload — F09-003."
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
              {isCompleted ? "Registration Completed" : "Registration Pending"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
            <dt className="text-muted-foreground">Applicant</dt>
            <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
            <dt className="text-muted-foreground">Unit</dt>
            <dd className="font-medium">{unit?.unitNo ?? booking.unitId}</dd>
            <dt className="text-muted-foreground">Sale Deed</dt>
            <dd className="font-medium">
              {deed.id} · v{deed.version}
            </dd>
            <dt className="text-muted-foreground">Deed Status</dt>
            <dd className="font-medium capitalize">{deed.status.replace("-", " ")}</dd>
          </dl>
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Registration Particulars</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="registrationNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registration Number</FormLabel>
                    <FormControl>
                      <Input disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="registrationDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registration Date</FormLabel>
                    <FormControl>
                      <Input type="date" disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="documentNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Document Number</FormLabel>
                    <FormControl>
                      <Input disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bookNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Book Number</FormLabel>
                    <FormControl>
                      <Input disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sroName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sub-Registrar Office (SRO)</FormLabel>
                    <FormControl>
                      <Input disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div />
              <FormField
                control={form.control}
                name="stampDuty"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stamp Duty (₹)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        disabled={isCompleted}
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="registrationCharges"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registration Charges (₹)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        disabled={isCompleted}
                        {...field}
                        value={field.value ?? ""}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="remarks"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Officer Remarks</FormLabel>
                    <FormControl>
                      <Textarea disabled={isCompleted} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Registered Deed Scan</CardTitle>
            </CardHeader>
            <CardContent>
              {isCompleted ? (
                deedFiles.length > 0 ? (
                  <p className="text-sm text-muted-foreground">{deedFiles[0].name}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">No deed scan on file.</p>
                )
              ) : (
                <FileUpload
                  files={deedFiles}
                  onChange={setDeedFiles}
                  accept=".pdf,.jpg,.png"
                  multiple={false}
                  label="Drag & drop the registered sale deed scan, or click to browse"
                />
              )}
            </CardContent>
          </Card>

          {isCompleted ? (
            <p className="text-sm text-muted-foreground">
              Registration is completed and can no longer be revised from this screen.
            </p>
          ) : (
            <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
              <Button type="submit" variant="outline" disabled={isSaving}>
                {isSaving ? "Saving…" : "Save Particulars"}
              </Button>
              <Button
                type="button"
                disabled={!record.record || completeMutation.isPending}
                onClick={() => completeMutation.mutate()}
              >
                {completeMutation.isPending ? "Completing…" : "Mark Registration Completed"}
              </Button>
            </div>
          )}
        </form>
      </Form>
    </PageContainer>
  );
}
