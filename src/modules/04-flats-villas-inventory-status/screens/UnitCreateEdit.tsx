import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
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

import { unitsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import type { Unit } from "@/domain/types";

const PROPERTY_TYPES = ["Flat", "Villa"] as const;
const BHK_OPTIONS = ["1BHK", "2BHK", "3BHK", "4BHK"] as const;
const PARKING_OPTIONS = ["Covered", "Open", "None"] as const;
const CONSTRUCTION_STATUSES = ["Under construction", "Ready to move"] as const;

/** Unit.propertyType conflates type + BHK (e.g. "2BHK", "3BHK Villa") — split for the form, recomposed on submit. */
function parsePropertyType(propertyType: string): { type: (typeof PROPERTY_TYPES)[number]; bhk: (typeof BHK_OPTIONS)[number] } {
  const isVilla = propertyType.includes("Villa");
  const match = propertyType.match(/^(\d+)\s*BHK/i);
  const bhk = (match ? `${match[1]}BHK` : "2BHK") as (typeof BHK_OPTIONS)[number];
  return { type: isVilla ? "Villa" : "Flat", bhk: BHK_OPTIONS.includes(bhk) ? bhk : "2BHK" };
}

function composePropertyType(type: (typeof PROPERTY_TYPES)[number], bhk: string): string {
  return type === "Villa" ? `${bhk} Villa` : bhk;
}

/** Bedrooms/bathrooms/balconies aren't captured fields here — derived from BHK, mirroring mocks/fixtures.ts's layoutFor. */
function layoutForBhk(bhk: string, parking: Unit["layout"]["parking"]): Unit["layout"] {
  const count = parseInt(bhk, 10) || 1;
  return { bedrooms: count, bathrooms: count, balconies: count >= 3 ? 2 : 1, parking };
}

const formSchema = z.object({
  projectId: z.string().min(1, "Project is required"),
  unitNo: z.string().min(1, "Unit number is required"),
  type: z.enum(PROPERTY_TYPES),
  bhk: z.enum(BHK_OPTIONS),
  tower: z.string().optional(),
  floor: z.number().optional(),
  carpetArea: z.number().min(0, "Must be zero or more"),
  builtUpArea: z.number().min(0, "Must be zero or more"),
  parking: z.enum(PARKING_OPTIONS),
  facing: z.string().optional(),
  constructionStatus: z.enum(CONSTRUCTION_STATUSES),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  projectId: "",
  unitNo: "",
  type: "Flat",
  bhk: "2BHK",
  tower: "",
  floor: undefined,
  carpetArea: 0,
  builtUpArea: 0,
  parking: "Covered",
  facing: "",
  constructionStatus: "Under construction",
};

const REGISTER_PATH = "/console/units";

/** F04-001 — Flat & Villa Unit Register: unit create/edit form. */
export function UnitCreateEdit() {
  const { unitId } = useParams<{ unitId: string }>();
  const isEditMode = Boolean(unitId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { identity } = useIdentity();
  const badge = usePermission("04");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canEdit = badge === "F";

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: isEditMode && canView,
  });
  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsGateway.list,
    enabled: canView,
  });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!unit) return undefined;
    const { type, bhk } = parsePropertyType(unit.propertyType);
    return {
      projectId: unit.projectId,
      unitNo: unit.unitNo,
      type,
      bhk,
      tower: unit.tower ?? "",
      floor: unit.floor,
      carpetArea: unit.areas.carpet,
      builtUpArea: unit.areas.builtUp,
      parking: unit.layout.parking,
      facing: unit.facing ?? "",
      constructionStatus: CONSTRUCTION_STATUSES.includes(unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
        ? (unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
        : "Under construction",
    };
  }, [unit]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const projectId = form.watch("projectId");
  const propertyKind = form.watch("type");

  const { data: siblingUnits } = useQuery({
    queryKey: ["units", "byProject", projectId],
    queryFn: () => unitsGateway.listByProject(projectId),
    enabled: canView && !!projectId,
  });

  const createMutation = useMutation({
    mutationFn: (input: Parameters<typeof unitsGateway.create>[0]) => unitsGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Unit>) => unitsGateway.update(unitId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: FormValues) {
    const duplicate = siblingUnits?.find(
      (u) => u.id !== unitId && u.unitNo.trim().toLowerCase() === values.unitNo.trim().toLowerCase(),
    );
    if (duplicate) {
      form.setError("unitNo", { message: "This unit number already exists in the selected project" });
      return;
    }

    const propertyType = composePropertyType(values.type, values.bhk);
    const isFlat = values.type === "Flat";

    if (isEditMode) {
      const patch: Partial<Unit> = {
        projectId: values.projectId,
        unitNo: values.unitNo,
        propertyType,
        areas: { carpet: values.carpetArea, builtUp: values.builtUpArea },
        facing: values.facing ? values.facing : undefined,
        constructionStatus: values.constructionStatus,
        tower: isFlat && values.tower ? values.tower : undefined,
        floor: isFlat ? values.floor : undefined,
        layout: layoutForBhk(values.bhk, values.parking),
      };
      await updateMutation.mutateAsync(patch);
    } else {
      const input: Parameters<typeof unitsGateway.create>[0] = {
        projectId: values.projectId,
        unitNo: values.unitNo,
        propertyType,
        areas: { carpet: values.carpetArea, builtUp: values.builtUpArea },
        facing: values.facing ? values.facing : undefined,
        constructionStatus: values.constructionStatus,
        tower: isFlat && values.tower ? values.tower : undefined,
        floor: isFlat ? values.floor : undefined,
        layout: layoutForBhk(values.bhk, values.parking),
        amenities: [],
        pricing: { basePrice: 0, bookingAmount: 0, gst: 0, registrationCharge: 0, maintenanceCharge: 0, otherCharges: 0 },
        status: "draft",
        listedDate: new Date().toISOString().slice(0, 10),
      };
      await createMutation.mutateAsync(input);
    }

    await queryClient.invalidateQueries({ queryKey: ["units"] });
    toast.success(isEditMode ? "Unit updated" : "Unit created");
    navigate(REGISTER_PATH);
  }

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Unit Create/Edit not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if ((isEditMode && loadingUnit) || loadingProjects) {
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
          description="Only an authorised officer (Engineering Section) can create or edit units."
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Unit" : "New Unit"}
        description="Project reference, unit number, property type, location hierarchy, areas, parking, facing — F04-001."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={REGISTER_PATH}>
              <ArrowLeft />
              Back to Unit Register
            </Link>
          </Button>
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Project &amp; Identity</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={isEditMode}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects?.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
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
                name="unitNo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit Number</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. A-201" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Property Type</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                        {PROPERTY_TYPES.map((type) => (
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
                name="bhk"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>BHK</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select BHK" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BHK_OPTIONS.map((bhk) => (
                          <SelectItem key={bhk} value={bhk}>
                            {bhk.replace("BHK", " BHK")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {propertyKind === "Flat" ? (
            <Card>
              <CardHeader>
                <CardTitle>Location Hierarchy</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="tower"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tower / Block</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g. A" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="floor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Floor</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          value={field.value ?? ""}
                          onChange={(e) => field.onChange(e.target.value === "" ? undefined : e.target.valueAsNumber)}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Areas &amp; Layout</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="carpetArea"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Carpet Area (sq ft)</FormLabel>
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
              <FormField
                control={form.control}
                name="builtUpArea"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Built-up Area (sq ft)</FormLabel>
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
              <FormField
                control={form.control}
                name="parking"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Parking</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select parking" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PARKING_OPTIONS.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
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
                name="facing"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Facing</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. East" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Construction Status</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="constructionStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Construction Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONSTRUCTION_STATUSES.map((status) => (
                          <SelectItem key={status} value={status}>
                            {status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
              {isSaving ? "Saving…" : "Save Unit"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
