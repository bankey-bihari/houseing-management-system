import { useMemo } from "react";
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
import { Separator } from "@/shared/components/ui/separator";
import { Input } from "@/shared/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { formatRupees } from "@/shared/lib/format";
import { totalCost } from "@/domain/calculations";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { saleDeedGateway } from "../mocks/gateway";

/**
 * Static approved-template clauses — Assumptions: "BDA provides deed
 * templates". Not booking-specific, so it isn't stored per deed; only the
 * measurements and version/approval history are (F09-002 data model).
 */
const DEED_TERMS = [
  "The Vendor conveys the schedule property to the Purchaser free of all encumbrances, subject to BDA regulations.",
  "The consideration stated has been received in full from the Purchaser as per the payment schedule below.",
  "The Purchaser shall bear all registration charges and statutory dues arising from this deed.",
  "This draft is subject to authorised review, revision, and approval before it is released for offline registration.",
];

const measurementsSchema = z.object({
  carpetAreaSqft: z.number().positive("Enter a carpet area greater than 0"),
  builtUpAreaSqft: z.number().positive("Enter a built-up area greater than 0"),
});

type FormValues = z.infer<typeof measurementsSchema>;

/** F09-002 — Draft Sale Deed Editor: template merge of parties, measurements, consideration, payment schedule, and terms; generates or revises the current draft version. */
export function DraftSaleDeedEditor() {
  const { caseId } = useParams<{ caseId: string }>();
  const queryClient = useQueryClient();

  const { data: record, isLoading: loadingCase } = useQuery({
    queryKey: ["sale-deed", "case", caseId],
    queryFn: () => saleDeedGateway.getCase(caseId!),
    enabled: !!caseId,
  });
  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", record?.booking.unitId],
    queryFn: () => unitsGateway.get(record!.booking.unitId),
    enabled: !!record,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });

  const isDraftEditable = !record?.deed || record.deed.status === "draft";

  const defaultValues = useMemo<FormValues>(
    () => ({
      carpetAreaSqft: record?.deed?.measurements.carpetAreaSqft ?? unit?.areas.carpet ?? 0,
      builtUpAreaSqft: record?.deed?.measurements.builtUpAreaSqft ?? unit?.areas.builtUp ?? 0,
    }),
    [record, unit],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(measurementsSchema),
    values: defaultValues,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["sale-deed", "case", caseId] });
    queryClient.invalidateQueries({ queryKey: ["sale-deed", "eligible-worklist"] });
  };

  const generateMutation = useMutation({
    mutationFn: (measurements: Record<string, number>) => saleDeedGateway.generate(caseId!, measurements),
    onSuccess: () => {
      invalidate();
      toast.success("Draft sale deed generated");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveDraftMutation = useMutation({
    mutationFn: (measurements: Record<string, number>) => saleDeedGateway.saveDraft(record!.deed!.id, measurements),
    onSuccess: () => {
      invalidate();
      toast.success("Draft sale deed updated");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isLoading = loadingCase || (!!record && loadingUnit);
  const isSaving = generateMutation.isPending || saveDraftMutation.isPending;

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Case not found"
          description={`No allotment case exists with reference ${caseId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application, due, letter, deed } = record;

  function onSubmit(values: FormValues) {
    if (deed) {
      saveDraftMutation.mutate(values);
    } else {
      generateMutation.mutate(values);
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Draft Sale Deed — ${booking.id}`}
        description="Template merge of parties, measurements, consideration, payment schedule, and terms — F09-002."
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
            <CardTitle className="text-base">Deed Preview</CardTitle>
            <Badge variant={deed ? "create" : "outline"}>
              {deed ? `Draft · v${deed.version}` : "Not Yet Generated"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-6">
            <div className="text-center">
              <p className="text-xs tracking-wide text-muted-foreground uppercase">Bangalore Development Authority</p>
              <h2 className="mt-1 text-lg font-semibold">Sale Deed (Draft)</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {deed ? `${deed.id} · Allotment Letter ${letter?.id ?? "—"}` : "Preview — not yet generated"}
              </p>
            </div>

            <Separator className="my-4" />

            <div className="space-y-3 text-sm">
              <p className="font-medium">Parties</p>
              <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
                <dt className="text-muted-foreground">Vendor</dt>
                <dd className="font-medium">Bangalore Development Authority</dd>
                <dt className="text-muted-foreground">Purchaser</dt>
                <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
                <dt className="text-muted-foreground">Purchaser Address</dt>
                <dd className="col-span-3 font-medium sm:col-span-3">
                  {application?.applicant?.address
                    ? `${application.applicant.address.line1}, ${application.applicant.address.city}, ${application.applicant.address.state} ${application.applicant.address.pincode}`
                    : "—"}
                </dd>
              </dl>
            </div>

            <Separator className="my-4" />

            <div className="space-y-3 text-sm">
              <p className="font-medium">Property</p>
              <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
                <dt className="text-muted-foreground">Project</dt>
                <dd className="font-medium">{project?.name ?? "—"}</dd>
                <dt className="text-muted-foreground">Unit</dt>
                <dd className="font-medium">
                  {unit?.unitNo ?? booking.unitId}
                  {unit?.tower ? ` · Tower ${unit.tower}` : ""}
                </dd>
              </dl>
            </div>

            <Separator className="my-4" />

            <div className="space-y-3 text-sm">
              <p className="font-medium">Consideration &amp; Payment Schedule</p>
              <dl className="grid grid-cols-2 gap-y-2 sm:grid-cols-4">
                <dt className="text-muted-foreground">Total Consideration</dt>
                <dd className="font-tabular font-medium">{unit ? formatRupees(totalCost(unit.pricing)) : "—"}</dd>
                <dt className="text-muted-foreground">Amount Paid</dt>
                <dd className="font-tabular font-medium">{due ? formatRupees(due.paidAmount) : "—"}</dd>
                <dt className="text-muted-foreground">Payment Head</dt>
                <dd className="font-medium">{due?.head ?? "—"}</dd>
                <dt className="text-muted-foreground">Payment Status</dt>
                <dd className="font-medium capitalize">{due?.status ?? "—"}</dd>
              </dl>
            </div>

            <Separator className="my-4" />

            <div>
              <p className="font-medium">Terms</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {DEED_TERMS.map((term) => (
                  <li key={term}>{term}</li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Property Measurements</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="carpetAreaSqft"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Carpet Area (sqft)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        disabled={!isDraftEditable}
                        {...field}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="builtUpAreaSqft"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Built-up Area (sqft)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        disabled={!isDraftEditable}
                        {...field}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {!isDraftEditable ? (
            <p className="text-sm text-muted-foreground">
              This deed is {deed?.status.replace("-", " ")} and can no longer be revised from this screen.
            </p>
          ) : (
            <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving…" : deed ? "Save Revision" : "Generate Draft"}
              </Button>
            </div>
          )}
        </form>
      </Form>
    </PageContainer>
  );
}
