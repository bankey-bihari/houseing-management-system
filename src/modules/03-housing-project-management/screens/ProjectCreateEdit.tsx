import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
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
import { projectsGateway } from "../mocks/gateway";
import type { Project } from "@/domain/types";

const PROJECT_TYPES = ["Flats", "Villas", "Plots", "Row Houses"] as const;

/** Curated society-level amenities — no Module 02 master list exists yet for this domain. */
const AMENITY_OPTIONS = [
  "Clubhouse",
  "Park",
  "Gym",
  "Gated community",
  "Underground parking",
  "24x7 Security",
  "Children's play area",
  "Power backup",
  "Solar power",
  "Rainwater harvesting",
] as const;

const formSchema = z
  .object({
    name: z.string().min(1, "Project name is required"),
    type: z.string().min(1, "Type is required"),
    layout: z.string().optional(),
    zone: z.string().min(1, "Zone is required"),
    city: z.string().min(1, "City is required"),
    phase: z.string().optional(),
    totalUnits: z.number().min(0, "Must be zero or more"),
    amenities: z.array(z.string()),
    bookingOpensAt: z.date().optional(),
    bookingClosesAt: z.date().optional(),
    completionDate: z.date().optional(),
  })
  .refine((data) => !data.bookingOpensAt || !data.bookingClosesAt || data.bookingClosesAt >= data.bookingOpensAt, {
    message: "Booking close date must be on or after the open date",
    path: ["bookingClosesAt"],
  });

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  name: "",
  type: "",
  layout: "",
  zone: "",
  city: "",
  phase: "",
  totalUnits: 0,
  amenities: [],
  bookingOpensAt: undefined,
  bookingClosesAt: undefined,
  completionDate: undefined,
};

const REGISTER_PATH = "/console/projects";

/** F03-001 — Housing Project Register: Create/Edit form (identity, location/layout/phase/zone, counts, amenities, booking window, completion date). */
export function ProjectCreateEdit() {
  const { projectId } = useParams<{ projectId: string }>();
  const isEditMode = Boolean(projectId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { identity } = useIdentity();
  const badge = usePermission("03");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canEdit = badge === "F";

  const { data: project, isLoading } = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => projectsGateway.get(projectId!),
    enabled: isEditMode && canView,
  });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!project) return undefined;
    return {
      name: project.name,
      type: project.type,
      layout: project.layout ?? "",
      zone: project.location.zone,
      city: project.location.city,
      phase: project.location.phase ?? "",
      totalUnits: project.unitCounts.total,
      amenities: project.amenities,
      bookingOpensAt: project.bookingWindow?.opensAt ? new Date(project.bookingWindow.opensAt) : undefined,
      bookingClosesAt: project.bookingWindow?.closesAt ? new Date(project.bookingWindow.closesAt) : undefined,
      completionDate: project.completionDate ? new Date(project.completionDate) : undefined,
    };
  }, [project]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  type CreateInput = Omit<Project, "id" | "documents" | "status" | "history" | "publishHistory" | "assignedApproverLevel" | "assignedTo">;

  const createMutation = useMutation({
    mutationFn: (input: CreateInput) => projectsGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<CreateInput>) => projectsGateway.update(projectId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: FormValues) {
    const payload: CreateInput = {
      name: values.name,
      type: values.type,
      layout: values.layout ? values.layout : undefined,
      location: {
        zone: values.zone,
        city: values.city,
        phase: values.phase ? values.phase : undefined,
      },
      unitCounts: { total: values.totalUnits },
      amenities: values.amenities,
      bookingWindow:
        values.bookingOpensAt && values.bookingClosesAt
          ? { opensAt: format(values.bookingOpensAt, "yyyy-MM-dd"), closesAt: format(values.bookingClosesAt, "yyyy-MM-dd") }
          : undefined,
      completionDate: values.completionDate ? format(values.completionDate, "yyyy-MM-dd") : undefined,
    };

    const saved = isEditMode ? await updateMutation.mutateAsync(payload) : await createMutation.mutateAsync(payload);

    await queryClient.invalidateQueries({ queryKey: ["projects"] });
    toast.success(isEditMode ? "Project updated" : "Project created");
    navigate(isEditMode ? `${REGISTER_PATH}/${saved.id}` : REGISTER_PATH);
  }

  function toggleAmenity(field: { value: string[]; onChange: (v: string[]) => void }, amenity: string, checked: boolean) {
    field.onChange(checked ? [...field.value, amenity] : field.value.filter((a) => a !== amenity));
  }

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Project Create/Edit not available"
          description="This identity has no access to Module 03 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (isEditMode && isLoading) {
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
          description="Only an authorised officer (Engineering Section) can create or edit projects."
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Project Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Project" : "New Project"}
        description="Identity, location/layout/phase/zone, counts, amenities, booking window, completion date — F03-001."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={REGISTER_PATH}>
              <ArrowLeft />
              Back to Project Register
            </Link>
          </Button>
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Identity</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Project Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROJECT_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type}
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
                name="layout"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Layout</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. 2BHK / 3BHK block" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="zone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Zone</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phase"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phase</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Optional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Counts</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="totalUnits"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Units</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Amenities</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="amenities"
                render={({ field }) => (
                  <FormItem>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {AMENITY_OPTIONS.map((amenity) => (
                        <label key={amenity} className="flex items-center gap-2.5 text-sm font-normal">
                          <Checkbox
                            checked={field.value.includes(amenity)}
                            onCheckedChange={(checked) => toggleAmenity(field, amenity, checked === true)}
                          />
                          {amenity}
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
              <CardTitle>Booking Window &amp; Completion</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
              <FormField
                control={form.control}
                name="completionDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Completion Date</FormLabel>
                    <FormControl>
                      <DatePicker value={field.value} onChange={field.onChange} />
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
              {isSaving ? "Saving…" : "Save Project"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
