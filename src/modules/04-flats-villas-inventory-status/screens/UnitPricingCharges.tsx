import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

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

import { unitsGateway } from "../mocks/gateway";
import { totalCost, pricePerSqft } from "@/domain/calculations";
import { formatRupees } from "@/shared/lib/format";
import type { Unit } from "@/domain/types";

const formSchema = z.object({
  basePrice: z.number().min(0, "Must be zero or more"),
  bookingAmount: z.number().min(0, "Must be zero or more"),
  gst: z.number().min(0, "Must be zero or more"),
  registrationCharge: z.number().min(0, "Must be zero or more"),
  maintenanceCharge: z.number().min(0, "Must be zero or more"),
  otherCharges: z.number().min(0, "Must be zero or more"),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  basePrice: 0,
  bookingAmount: 0,
  gst: 0,
  registrationCharge: 0,
  maintenanceCharge: 0,
  otherCharges: 0,
};

function detailPath(unitId: string): string {
  return `/console/units/${unitId}`;
}

/** F04-002 — Unit Pricing & Charges: base price, booking amount, GST, registration/maintenance/other charges, total-cost display. */
export function UnitPricingCharges() {
  const { unitId } = useParams<{ unitId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { identity } = useIdentity();
  const badge = usePermission("04");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canEdit = badge === "F";

  const { data: unit, isLoading } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId && canView,
  });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!unit) return undefined;
    return { ...unit.pricing };
  }, [unit]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const watched = form.watch();
  const previewTotal = totalCost(watched);

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Unit["pricing"]>) => unitsGateway.updatePricing(unitId!, patch),
  });

  async function onSubmit(values: FormValues) {
    await updateMutation.mutateAsync(values);
    await queryClient.invalidateQueries({ queryKey: ["units", unitId] });
    toast.success("Pricing & charges updated");
    navigate(detailPath(unitId!));
  }

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Unit Pricing & Charges not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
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

  if (!canEdit) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Edit not available"
          description="Only an authorised officer (Engineering Section) can edit unit pricing & charges."
          action={
            <Button asChild variant="outline">
              <Link to={detailPath(unit.id)}>Back to Unit Detail</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={`${unit.unitNo} — Pricing & Charges`}
        description="Base price, booking amount, GST, registration/maintenance/other charges — F04-002."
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
              <CardTitle>Charges</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="basePrice"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Base Price</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bookingAmount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Booking Amount</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="gst"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>GST</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="registrationCharge"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Registration Charge</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="maintenanceCharge"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Maintenance Charge</FormLabel>
                    <FormControl>
                      <Input type="number" min={0} {...field} onChange={(e) => field.onChange(e.target.valueAsNumber)} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="otherCharges"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Other Charges</FormLabel>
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
              <CardTitle>Total Cost</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-y-2 text-sm sm:grid-cols-4">
                <dt className="text-muted-foreground">Price / sqft</dt>
                <dd className="font-tabular font-medium">{formatRupees(pricePerSqft({ pricing: watched, areas: unit.areas }))}</dd>
                <dt className="text-muted-foreground">Total Cost</dt>
                <dd className="font-tabular font-semibold">{formatRupees(previewTotal)}</dd>
              </dl>
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="button" variant="outline" onClick={() => navigate(detailPath(unit.id))}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Saving…" : "Save Pricing"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
