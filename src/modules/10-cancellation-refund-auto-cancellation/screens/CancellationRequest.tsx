import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { ClipboardList, FileQuestion, Info, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Textarea } from "@/shared/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from "@/shared/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";

import type { Booking, CancellationRequest as CancellationRequestType } from "@/domain/types";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { cancellationsGateway } from "../mocks/gateway";

type BadgeVariant = "approve" | "create" | "destructive" | "outline";

const STATUS_LABEL: Record<CancellationRequestType["status"], string> = {
  submitted: "Submitted",
  "under-review": "Under Review",
  "under-approval": "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
};

const STATUS_BADGE: Record<CancellationRequestType["status"], BadgeVariant> = {
  submitted: "approve",
  "under-review": "approve",
  "under-approval": "approve",
  approved: "create",
  rejected: "destructive",
  "sent-back": "destructive",
  "on-hold": "outline",
};

/** What the citizen is waiting on next, for every non-terminal status. */
const NEXT_STEP_LABEL: Partial<Record<CancellationRequestType["status"], string>> = {
  submitted: "Awaiting Housing/Estate Officer review",
  "under-review": "Awaiting review outcome",
  "under-approval": "Awaiting approver decision",
  "sent-back": "Sent back for clarification — contact the Housing/Estate Office",
  "on-hold": "On hold — awaiting further update",
};

function buildTimelineSteps(request: CancellationRequestType): TimelineStep[] {
  const steps: TimelineStep[] = request.history.map((entry) => ({
    id: entry.id,
    title: entry.action,
    description: entry.remarks,
    timestamp: format(new Date(entry.at), "d MMM yyyy"),
    status: "complete",
  }));
  const isTerminal = request.status === "approved" || request.status === "rejected";
  if (!isTerminal) {
    steps.push({
      id: `${request.id}-next`,
      title: NEXT_STEP_LABEL[request.status] ?? "Awaiting next update",
      status: "current",
    });
  }
  return steps;
}

const formSchema = z.object({
  bookingId: z.string().min(1, "Select a booking to cancel"),
  reason: z.string().trim().min(20, "Please provide at least 20 characters describing your reason"),
});
type FormValues = z.infer<typeof formSchema>;

/** F10-001 — Citizen: Cancellation Request. Reason capture, supporting documents, eligibility guidance, and status tracking. */
export function CancellationRequest() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedBookingId = searchParams.get("bookingId");
  const [docFiles, setDocFiles] = useState<UploadedFile[]>([]);

  const { data: eligibleBookings, isLoading: loadingEligible } = useQuery({
    queryKey: ["cancellations", "eligible", identity.citizenId],
    queryFn: () => cancellationsGateway.listEligibleBookings(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const { data: myRequests, isLoading: loadingRequests } = useQuery({
    queryKey: ["cancellations", "citizen", identity.citizenId],
    queryFn: () => cancellationsGateway.listByCitizen(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({ queryKey: ["units"], queryFn: unitsGateway.list });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });

  // Deep-link from MyBookings' "Request Cancellation" button — preselect the
  // booking only once it's confirmed eligible, never trust the query param alone.
  const isPreselectedEligible = eligibleBookings?.some((b) => b.id === preselectedBookingId) ?? false;
  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!eligibleBookings) return undefined;
    return { bookingId: isPreselectedEligible ? preselectedBookingId! : "", reason: "" };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreselectedEligible, preselectedBookingId, !!eligibleBookings]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { bookingId: "", reason: "" },
    values: hydratedValues,
  });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      cancellationsGateway.create({
        bookingId: values.bookingId,
        citizenId: identity.citizenId!,
        reason: values.reason,
        documents: docFiles.map((f) => ({ id: f.id, name: f.name, size: f.size })),
      }),
    onSuccess: () => {
      toast.success("Cancellation request submitted");
      form.reset({ bookingId: "", reason: "" });
      setDocFiles([]);
      queryClient.invalidateQueries({ queryKey: ["cancellations"] });
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Cancellation Request is citizen-only"
          description="Switch to the Citizen identity to request or track a booking cancellation."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingEligible || loadingRequests || loadingUnits || loadingProjects;
  if (isLoading || !eligibleBookings || !myRequests || !units || !projects) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  function bookingLabel(booking: Booking): string {
    const unit = units!.find((u) => u.id === booking.unitId);
    const project = unit ? projects!.find((p) => p.id === unit.projectId) : undefined;
    return `${booking.id} — ${project?.name ?? "Project"} ${unit?.unitNo ?? booking.unitId}`;
  }

  return (
    <PageContainer>
      <PageHeader
        title="Cancellation Request"
        description="Request voluntary cancellation of an eligible booking, and track its progress through review and approval."
      />

      <Alert>
        <Info />
        <AlertTitle>Eligibility guidance</AlertTitle>
        <AlertDescription>
          <p>
            Voluntary cancellation is available only for a confirmed booking, before its sale deed is registered, and
            is subject to BDA&apos;s configured cancellation policy.
          </p>
          <p>
            Every request is reviewed by a Housing/Estate Officer and requires approval. If approved, the booking is
            cancelled and any eligible refund is processed separately.
          </p>
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Request a New Cancellation</CardTitle>
          <CardDescription>Select the booking you want to cancel and describe your reason.</CardDescription>
        </CardHeader>
        <CardContent>
          {eligibleBookings.length === 0 ? (
            <EmptyState
              icon={FileQuestion}
              title="No eligible bookings"
              description="You have no confirmed booking currently eligible for voluntary cancellation."
            />
          ) : (
            <Form {...form}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void form.handleSubmit((values) => createMutation.mutate(values))();
                }}
                className="flex flex-col gap-5"
              >
                <FormField
                  control={form.control}
                  name="bookingId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Booking</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            {/* Radix only learns an item's label once SelectContent has mounted at
                                least once, which never happens for a pre-set value the user hasn't
                                opened the dropdown for yet — so the label is supplied explicitly. */}
                            <SelectValue placeholder="Select a booking to cancel">
                              {field.value ? bookingLabel(eligibleBookings.find((b) => b.id === field.value)!) : undefined}
                            </SelectValue>
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {eligibleBookings.map((booking) => (
                            <SelectItem key={booking.id} value={booking.id}>
                              {bookingLabel(booking)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reason for Cancellation</FormLabel>
                      <FormControl>
                        <Textarea rows={4} placeholder="Explain why you want to cancel this booking..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">
                    Supporting Documents <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                  </p>
                  <FileUpload files={docFiles} onChange={setDocFiles} accept="image/*,.pdf" />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? "Submitting…" : "Submit Cancellation Request"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold tracking-tight">Your Cancellation Requests</h2>
        {myRequests.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No cancellation requests yet"
            description="Requests you submit will appear here with their review and approval status."
          />
        ) : (
          myRequests.map(({ request, booking }) => (
            <Card key={request.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle className="text-base">
                      {request.id}
                      {booking ? ` — ${bookingLabel(booking)}` : ""}
                    </CardTitle>
                    <CardDescription>Submitted {format(new Date(request.createdAt), "d MMM yyyy")}</CardDescription>
                  </div>
                  <Badge variant={STATUS_BADGE[request.status]}>{STATUS_LABEL[request.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <p className="text-sm text-muted-foreground">{request.reason}</p>
                <Timeline steps={buildTimelineSteps(request)} />
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </PageContainer>
  );
}
