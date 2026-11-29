import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { notificationsGateway } from "../mocks/gateway";
import type { Notification, Project } from "@/domain/types";

/** Curated required-document checklist — no Module 02 master list exists yet for this domain (mirrors ProjectCreateEdit's amenities). */
export const DOCUMENT_OPTIONS = [
  "Identity proof",
  "Address proof",
  "PAN card",
  "Passport-size photograph",
  "Income proof",
  "Bank statement",
] as const;

const formSchema = z
  .object({
    projectId: z.string().min(1, "Select a project"),
    unitIds: z.array(z.string()).min(1, "Select at least one unit"),
    title: z.string().min(1, "Title is required"),
    bookingOpensAt: z.date({ error: "Booking open date is required" }),
    bookingClosesAt: z.date({ error: "Booking close date is required" }),
    priceSummary: z.string().min(1, "Price summary is required"),
    bookingAmount: z.number().min(1, "Booking amount must be greater than zero"),
    requiredDocuments: z.array(z.string()).min(1, "Select at least one required document"),
    paymentSchedule: z.string().min(1, "Payment schedule is required"),
    cancellationRefundPolicy: z.string().min(1, "Cancellation/refund policy is required"),
    termsAndConditions: z.string().min(1, "Terms & conditions are required"),
  })
  .refine((data) => data.bookingClosesAt >= data.bookingOpensAt, {
    message: "Booking close date must be on or after the open date",
    path: ["bookingClosesAt"],
  });

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  projectId: "",
  unitIds: [],
  title: "",
  bookingOpensAt: undefined as unknown as Date,
  bookingClosesAt: undefined as unknown as Date,
  priceSummary: "",
  bookingAmount: 0,
  requiredDocuments: [],
  paymentSchedule: "",
  cancellationRefundPolicy: "",
  termsAndConditions: "",
};

const REGISTER_PATH = "/console/notifications";

/** Projects eligible for a notification — F05-001 Business Rule: "only approved/published projects ... may be notified." */
function isEligibleProject(project: Project): boolean {
  return project.status === "approved" || project.status === "published";
}

/** F05-001 — Housing Notification Register: Create/Edit form (project/unit summary, prices, booking amount, required documents, booking window, payment schedule, refund policy, T&Cs). */
export function NotificationCreateEdit() {
  const { notificationId } = useParams<{ notificationId: string }>();
  const isEditMode = Boolean(notificationId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const badge = usePermission("05");
  const canEdit = badge === "F";

  const { data: notification, isLoading: loadingNotification } = useQuery({
    queryKey: ["notifications", notificationId],
    queryFn: () => notificationsGateway.get(notificationId!),
    enabled: isEditMode && canEdit,
  });
  const { data: projects, isLoading: loadingProjects } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });

  const eligibleProjects = useMemo(() => (projects ?? []).filter(isEligibleProject), [projects]);

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!notification) return undefined;
    return {
      projectId: notification.projectId,
      unitIds: notification.unitIds,
      title: notification.title,
      bookingOpensAt: new Date(notification.bookingWindow.opensAt),
      bookingClosesAt: new Date(notification.bookingWindow.closesAt),
      priceSummary: notification.priceSummary,
      bookingAmount: notification.bookingAmount,
      requiredDocuments: notification.requiredDocuments,
      paymentSchedule: notification.paymentSchedule,
      cancellationRefundPolicy: notification.cancellationRefundPolicy,
      termsAndConditions: notification.termsAndConditions,
    };
  }, [notification]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const selectedProjectId = form.watch("projectId");
  const { data: projectUnits, isLoading: loadingUnits } = useQuery({
    queryKey: ["units", "byProject", selectedProjectId],
    queryFn: () => unitsGateway.listByProject(selectedProjectId),
    enabled: Boolean(selectedProjectId),
  });

  type CreateInput = Omit<Notification, "id" | "status" | "history" | "changeHistory" | "createdAt" | "updatedAt">;

  const createMutation = useMutation({
    mutationFn: (input: CreateInput) => notificationsGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<CreateInput>) => notificationsGateway.update(notificationId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: FormValues) {
    const payload: CreateInput = {
      projectId: values.projectId,
      unitIds: values.unitIds,
      title: values.title,
      bookingWindow: {
        opensAt: format(values.bookingOpensAt, "yyyy-MM-dd"),
        closesAt: format(values.bookingClosesAt, "yyyy-MM-dd"),
      },
      priceSummary: values.priceSummary,
      bookingAmount: values.bookingAmount,
      requiredDocuments: values.requiredDocuments,
      paymentSchedule: values.paymentSchedule,
      cancellationRefundPolicy: values.cancellationRefundPolicy,
      termsAndConditions: values.termsAndConditions,
    };

    if (isEditMode) {
      await updateMutation.mutateAsync(payload);
    } else {
      await createMutation.mutateAsync(payload);
    }

    await queryClient.invalidateQueries({ queryKey: ["notifications"] });
    toast.success(isEditMode ? "Notification updated" : "Notification created");
    navigate(REGISTER_PATH);
  }

  function toggleValue(field: { value: string[]; onChange: (v: string[]) => void }, value: string, checked: boolean) {
    field.onChange(checked ? [...field.value, value] : field.value.filter((v) => v !== value));
  }

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Notification Create/Edit not available"
          description="This identity has no access to Module 05 — switch identities to manage housing notifications."
        />
      </PageContainer>
    );
  }

  if (isEditMode && loadingNotification) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  if (!canEdit) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Create/edit not available"
          description="Only an authorised officer (Housing Estate Section) can create or edit notifications."
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Notification Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (isEditMode && notification && notification.status !== "draft") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="This notification can no longer be edited"
          description={`"${notification.title}" is ${notification.status} — only a draft notification can be edited.`}
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Notification Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Notification" : "New Notification"}
        description="Project/unit summary, prices, booking amount, required documents, booking window, payment schedule, refund policy, T&Cs — F05-001."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={REGISTER_PATH}>
              <ArrowLeft />
              Back to Notification Register
            </Link>
          </Button>
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Notification Title</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Kaveri Nagar Phase II — Tower A Booking Notification" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        form.setValue("unitIds", []);
                      }}
                      disabled={loadingProjects}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select an approved/published project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {eligibleProjects.map((project) => (
                          <SelectItem key={project.id} value={project.id}>
                            {project.name}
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
                name="bookingAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Booking Amount (Rs.)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min={0}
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

          <Card>
            <CardHeader>
              <CardTitle>Unit Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="unitIds"
                render={({ field }) => (
                  <FormItem>
                    {!selectedProjectId ? (
                      <p className="text-sm text-muted-foreground">Select a project to list its available units.</p>
                    ) : loadingUnits ? (
                      <Skeleton className="h-24 w-full" />
                    ) : !projectUnits || projectUnits.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No units found under this project.</p>
                    ) : (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {projectUnits.map((unit) => (
                          <label key={unit.id} className="flex items-center gap-2.5 text-sm font-normal">
                            <Checkbox
                              checked={field.value.includes(unit.id)}
                              onCheckedChange={(checked) => toggleValue(field, unit.id, checked === true)}
                            />
                            {unit.unitNo} — {unit.propertyType}
                          </label>
                        ))}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Booking Window</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="bookingOpensAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Booking Opens</FormLabel>
                    <FormControl>
                      <DatePicker value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bookingClosesAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Booking Closes</FormLabel>
                    <FormControl>
                      <DatePicker value={field.value} onChange={field.onChange} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Prices</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="priceSummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price Summary</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} placeholder="e.g. 2 BHK from Rs. 48.5 L; 3 BHK from Rs. 62 L, all-inclusive of GST and registration." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Required Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="requiredDocuments"
                render={({ field }) => (
                  <FormItem>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {DOCUMENT_OPTIONS.map((doc) => (
                        <label key={doc} className="flex items-center gap-2.5 text-sm font-normal">
                          <Checkbox
                            checked={field.value.includes(doc)}
                            onCheckedChange={(checked) => toggleValue(field, doc, checked === true)}
                          />
                          {doc}
                        </label>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payment Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="paymentSchedule"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea {...field} rows={2} placeholder="e.g. 10% booking amount at booking; 40% on allotment; 40% on registration; 10% on possession." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cancellation / Refund Policy</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="cancellationRefundPolicy"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea {...field} rows={2} placeholder="e.g. Voluntary cancellation attracts a 10% deduction on the booking amount; balance refunded within 30 days." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Terms &amp; Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="termsAndConditions"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea {...field} rows={3} placeholder="e.g. Allotment is subject to document verification and available inventory at the time of booking." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="button" variant="outline" onClick={() => navigate(REGISTER_PATH)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save Notification"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
