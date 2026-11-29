import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { formatRupees } from "@/shared/lib/format";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";

import { unitsGateway, changeRequestsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import type { Unit, UnitChangeRequest as UnitChangeRequestRecord } from "@/domain/types";

const PROPERTY_TYPES = ["Flat", "Villa"] as const;
const BHK_OPTIONS = ["1BHK", "2BHK", "3BHK", "4BHK"] as const;
const PARKING_OPTIONS = ["Covered", "Open", "None"] as const;
const CONSTRUCTION_STATUSES = ["Under construction", "Ready to move"] as const;
const PRICING_FIELDS = ["basePrice", "bookingAmount", "gst", "registrationCharge", "maintenanceCharge", "otherCharges"] as const;

/** `Unit.propertyType` conflates type + BHK (e.g. "2BHK", "3BHK Villa") — split for the form, recomposed on submit (mirrors `UnitCreateEdit`). */
function parsePropertyType(propertyType: string): { type: (typeof PROPERTY_TYPES)[number]; bhk: (typeof BHK_OPTIONS)[number] } {
  const isVilla = propertyType.includes("Villa");
  const match = propertyType.match(/^(\d+)\s*BHK/i);
  const bhk = (match ? `${match[1]}BHK` : "2BHK") as (typeof BHK_OPTIONS)[number];
  return { type: isVilla ? "Villa" : "Flat", bhk: BHK_OPTIONS.includes(bhk) ? bhk : "2BHK" };
}

function composePropertyType(type: (typeof PROPERTY_TYPES)[number], bhk: string): string {
  return type === "Villa" ? `${bhk} Villa` : bhk;
}

const formSchema = z.object({
  type: z.enum(PROPERTY_TYPES),
  bhk: z.enum(BHK_OPTIONS),
  carpetArea: z.number().min(0, "Must be zero or more"),
  builtUpArea: z.number().min(0, "Must be zero or more"),
  facing: z.string().optional(),
  constructionStatus: z.enum(CONSTRUCTION_STATUSES),
  parking: z.enum(PARKING_OPTIONS),
  amenities: z.string(),
  basePrice: z.number().min(0, "Must be zero or more"),
  bookingAmount: z.number().min(0, "Must be zero or more"),
  gst: z.number().min(0, "Must be zero or more"),
  registrationCharge: z.number().min(0, "Must be zero or more"),
  maintenanceCharge: z.number().min(0, "Must be zero or more"),
  otherCharges: z.number().min(0, "Must be zero or more"),
  reason: z.string().min(1, "Reason is required"),
});

type FormValues = z.infer<typeof formSchema>;
type DomainField = Exclude<keyof FormValues, "reason">;

const EMPTY_DEFAULTS: FormValues = {
  type: "Flat",
  bhk: "2BHK",
  carpetArea: 0,
  builtUpArea: 0,
  facing: "",
  constructionStatus: "Under construction",
  parking: "Covered",
  amenities: "",
  basePrice: 0,
  bookingAmount: 0,
  gst: 0,
  registrationCharge: 0,
  maintenanceCharge: 0,
  otherCharges: 0,
  reason: "",
};

const FIELD_LABEL: Record<DomainField, string> = {
  type: "Property Type",
  bhk: "BHK",
  carpetArea: "Carpet Area (sq.ft.)",
  builtUpArea: "Built-up Area (sq.ft.)",
  facing: "Facing",
  constructionStatus: "Construction Status",
  parking: "Parking",
  amenities: "Amenities",
  basePrice: "Base Price",
  bookingAmount: "Booking Amount",
  gst: "GST",
  registrationCharge: "Registration Charge",
  maintenanceCharge: "Maintenance Charge",
  otherCharges: "Other Charges",
};

function isPricingField(key: DomainField): key is (typeof PRICING_FIELDS)[number] {
  return (PRICING_FIELDS as readonly string[]).includes(key);
}

function formatFieldValue(key: DomainField, value: unknown): string {
  if (isPricingField(key)) return formatRupees(Number(value));
  if (key === "carpetArea" || key === "builtUpArea") return `${value} sq.ft.`;
  if (value === "" || value == null) return "—";
  return String(value);
}

/** Builds the `Unit`-shaped before/after partials the gateway persists, from only the officer-dirtied fields. */
function toUnitPartials(
  unit: Unit,
  changed: DomainField[],
  original: FormValues,
  current: FormValues,
): { before: Partial<Unit>; after: Partial<Unit> } {
  const before: Partial<Unit> = {};
  const after: Partial<Unit> = {};
  const touches = (keys: DomainField[]) => keys.some((k) => changed.includes(k));

  if (touches(["type", "bhk"])) {
    before.propertyType = unit.propertyType;
    after.propertyType = composePropertyType(current.type, current.bhk);
  }
  if (touches(["carpetArea", "builtUpArea"])) {
    before.areas = unit.areas;
    after.areas = { carpet: current.carpetArea, builtUp: current.builtUpArea };
  }
  if (changed.includes("facing")) {
    before.facing = unit.facing;
    after.facing = current.facing || undefined;
  }
  if (changed.includes("constructionStatus")) {
    before.constructionStatus = unit.constructionStatus;
    after.constructionStatus = current.constructionStatus;
  }
  if (changed.includes("parking")) {
    before.layout = unit.layout;
    after.layout = { ...unit.layout, parking: current.parking };
  }
  if (changed.includes("amenities")) {
    before.amenities = unit.amenities;
    after.amenities = current.amenities.split(",").map((a) => a.trim()).filter(Boolean);
  }
  if (touches([...PRICING_FIELDS])) {
    before.pricing = unit.pricing;
    after.pricing = {
      basePrice: current.basePrice,
      bookingAmount: current.bookingAmount,
      gst: current.gst,
      registrationCharge: current.registrationCharge,
      maintenanceCharge: current.maintenanceCharge,
      otherCharges: current.otherCharges,
    };
  }

  void original; // original values surface via the diff panel, not needed for the patch itself
  return { before, after };
}

const STATUS_LABEL: Record<UnitChangeRequestRecord["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  released: "Released",
  rejected: "Rejected",
  "sent-back": "Sent Back",
  "on-hold": "On Hold",
};

function detailPath(unitId: string): string {
  return `/console/units/${unitId}`;
}

/**
 * F04-005 (scoped) — Post-Publish Unit Change Request: propose a change to
 * a published unit's details/pricing with a before/after diff, reason, and
 * supporting documents. Creates a `pending` `UnitChangeRequest` only —
 * approval/reject/send-back and release onto the live `Unit` is the separate
 * Change Approval Worklist screen (#9), not built in this pass.
 */
export function UnitChangeRequest() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const badge = usePermission("04");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canPropose = badge === "F";

  const [files, setFiles] = useState<UploadedFile[]>([]);

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId && canView,
  });
  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit && canView,
  });
  const { data: history } = useQuery({
    queryKey: ["unitChangeRequests", unitId],
    queryFn: () => changeRequestsGateway.listByUnit(unitId!),
    enabled: !!unitId && canView,
  });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!unit) return undefined;
    const { type, bhk } = parsePropertyType(unit.propertyType);
    return {
      type,
      bhk,
      carpetArea: unit.areas.carpet,
      builtUpArea: unit.areas.builtUp,
      facing: unit.facing ?? "",
      constructionStatus: CONSTRUCTION_STATUSES.includes(unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
        ? (unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
        : "Under construction",
      parking: unit.layout.parking,
      amenities: unit.amenities.join(", "),
      basePrice: unit.pricing.basePrice,
      bookingAmount: unit.pricing.bookingAmount,
      gst: unit.pricing.gst,
      registrationCharge: unit.pricing.registrationCharge,
      maintenanceCharge: unit.pricing.maintenanceCharge,
      otherCharges: unit.pricing.otherCharges,
      reason: "",
    };
  }, [unit]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const watched = form.watch();
  const changed = hydratedValues
    ? (Object.keys(FIELD_LABEL) as DomainField[]).filter((key) => String(hydratedValues[key]) !== String(watched[key]))
    : [];

  const proposeMutation = useMutation({
    mutationFn: (input: { before: Partial<Unit>; after: Partial<Unit>; reason: string; supportingDocuments: UnitChangeRequestRecord["supportingDocuments"] }) =>
      changeRequestsGateway.propose({
        unitId: unit!.id,
        requestedBy: identity.label,
        reason: input.reason,
        before: input.before,
        after: input.after,
        supportingDocuments: input.supportingDocuments,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unitChangeRequests", unitId] });
      toast.success("Change request submitted");
      navigate(detailPath(unitId!));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Change Request not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (loadingUnit || loadingProject) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!unit) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit not found"
          description={`No unit exists with reference ${unitId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="/console/units">Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (project?.status !== "published") {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit is not published"
          description="A change request only applies to a unit whose project has been published — F04-005's published-unit-required rule."
          action={
            <Button asChild variant="outline">
              <Link to={detailPath(unit.id)}>Back to Unit Detail</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (!canPropose) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Propose change not available"
          description="Only an authorised officer (Engineering Section) can propose a post-publish change."
          action={
            <Button asChild variant="outline">
              <Link to={detailPath(unit.id)}>Back to Unit Detail</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  async function onSubmit(values: FormValues) {
    const { before, after } = toUnitPartials(unit!, changed, hydratedValues!, values);
    await proposeMutation.mutateAsync({
      before,
      after,
      reason: values.reason.trim(),
      supportingDocuments: files.map((f) => ({
        id: f.id,
        lineageId: f.id,
        unitId: unit!.id,
        documentType: "supporting-document" as const,
        title: f.name,
        fileName: f.name,
        fileSize: f.size,
        version: 1,
        uploadedBy: identity.label,
        uploadedAt: new Date().toISOString(),
        downloads: [],
      })),
    });
  }

  const canSubmit = changed.length > 0 && !proposeMutation.isPending;

  const historySteps: TimelineStep[] = (history ?? []).map((request) => {
    const latest = request.history.at(-1);
    return {
      id: request.id,
      title: `${STATUS_LABEL[request.status]} — ${request.reason}`,
      description: latest ? `${latest.actor}${latest.remarks ? ` — ${latest.remarks}` : ""}` : undefined,
      timestamp: format(new Date(request.requestedAt), "d MMM yyyy, h:mm a"),
      status: "complete",
    };
  });

  return (
    <PageContainer>
      <PageHeader
        title={`Propose Change — ${unit.unitNo}`}
        description="Propose a change to this published unit's details or pricing, with before/after review — F04-005."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={detailPath(unit.id)}>
              <ArrowLeft />
              Back to Unit Detail
            </Link>
          </Button>
        }
      />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Unit Details</CardTitle>
              <CardDescription>Edit any field below — only changed fields are proposed.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Property Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROPERTY_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>{t}</SelectItem>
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
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {BHK_OPTIONS.map((b) => (
                          <SelectItem key={b} value={b}>{b}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="carpetArea"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Carpet Area (sq.ft.)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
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
                    <FormLabel>Built-up Area (sq.ft.)</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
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
                      <Input placeholder="e.g. East" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="constructionStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Construction Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONSTRUCTION_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PARKING_OPTIONS.map((p) => (
                          <SelectItem key={p} value={p}>{p}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="amenities"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Amenities (comma-separated)</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Modular kitchen, Power backup" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pricing &amp; Charges</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PRICING_FIELDS.map((key) => (
                <FormField
                  key={key}
                  control={form.control}
                  name={key}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{FIELD_LABEL[key]}</FormLabel>
                      <FormControl>
                        <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Before / After</CardTitle>
              <CardDescription>{changed.length === 0 ? "No fields changed yet." : `${changed.length} field(s) changed.`}</CardDescription>
            </CardHeader>
            {changed.length > 0 && hydratedValues ? (
              <CardContent className="flex flex-col gap-2">
                {changed.map((key) => (
                  <div key={key} className="grid grid-cols-3 gap-2 border-b border-border pb-2 text-sm last:border-0">
                    <span className="font-medium">{FIELD_LABEL[key]}</span>
                    <span className="text-muted-foreground line-through">{formatFieldValue(key, hydratedValues[key])}</span>
                    <span className="font-medium">{formatFieldValue(key, watched[key])}</span>
                  </div>
                ))}
              </CardContent>
            ) : null}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Reason &amp; Supporting Documents</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Reason for this change (required)…" rows={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FileUpload files={files} onChange={setFiles} />
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="button" variant="outline" onClick={() => navigate(detailPath(unit.id))}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {proposeMutation.isPending ? "Submitting…" : "Submit Change Request"}
            </Button>
          </div>
        </form>
      </Form>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Request History</CardTitle>
          <CardDescription>Prior requests raised against this unit, most recent first.</CardDescription>
        </CardHeader>
        <CardContent>
          {historySteps.length > 0 ? <Timeline steps={historySteps} /> : <p className="text-sm text-muted-foreground">No change requests yet for this unit.</p>}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
