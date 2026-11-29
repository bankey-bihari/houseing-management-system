import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { Info, ShieldCheck, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { citizenProfileCompleteness } from "@/domain/calculations";
import type { Citizen } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Progress } from "@/shared/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";

import { citizensGateway } from "../mocks/gateway";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  mobile: z.string().min(1, "Mobile is required"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  guardianName: z.string().optional(),
  dob: z.date().optional(),
  // "" keeps the RadioGroup controlled from first render — see F07 applicant form note.
  gender: z.enum(["", "male", "female", "other"]),
  aadhaar: z.string().optional(),
  pan: z.string().optional(),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code").optional().or(z.literal("")),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  name: "",
  mobile: "",
  email: "",
  guardianName: "",
  dob: undefined,
  gender: "",
  aadhaar: "",
  pan: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
};

/** F06-002 — Citizen Profile: view/edit with completion indicator and restricted-field guidance. */
export function CitizenProfile() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const { data: citizen, isLoading } = useQuery({
    queryKey: ["citizens", identity.citizenId],
    queryFn: () => citizensGateway.get(identity.citizenId!),
    enabled: !!identity.citizenId,
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Citizen>) => citizensGateway.update(citizen!.id, patch),
    onSuccess: (updated) => {
      queryClient.setQueryData(["citizens", identity.citizenId], updated);
    },
  });

  const defaultValues = useMemo<FormValues | undefined>(() => {
    if (!citizen) return undefined;
    return {
      name: citizen.name,
      mobile: citizen.mobile,
      email: citizen.email ?? "",
      guardianName: citizen.guardianName ?? "",
      dob: citizen.dob ? new Date(citizen.dob) : undefined,
      gender: citizen.gender ?? "",
      aadhaar: citizen.aadhaar ?? "",
      pan: citizen.pan ?? "",
      addressLine1: citizen.address?.line1 ?? "",
      addressLine2: citizen.address?.line2 ?? "",
      city: citizen.address?.city ?? "",
      state: citizen.address?.state ?? "",
      pincode: citizen.address?.pincode ?? "",
    };
  }, [citizen]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: defaultValues,
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen profile view"
          description="This profile page belongs to the logged-in citizen — switch to the Citizen identity to view it."
        />
      </PageContainer>
    );
  }

  if (isLoading || !citizen || !defaultValues) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  // Verified mobile isn't replaced without BDA's re-verification process, and a
  // captured Aadhaar/PAN is identity evidence, not a free-edit field — both stay
  // locked once set (F06-002 business rules), same restricted-field pattern as
  // the F07-001 applicant-details prefill.
  const mobileLocked = citizen.status === "verified";
  const aadhaarLocked = Boolean(citizen.aadhaar);
  const panLocked = Boolean(citizen.pan);
  const anyLocked = mobileLocked || aadhaarLocked || panLocked;

  const completeness = citizenProfileCompleteness({
    ...citizen,
    ...buildPatch(form.watch()),
  });

  function buildPatch(values: FormValues): Partial<Citizen> {
    return {
      name: values.name,
      mobile: values.mobile,
      email: values.email || undefined,
      guardianName: values.guardianName || undefined,
      dob: values.dob ? format(values.dob, "yyyy-MM-dd") : undefined,
      gender: values.gender || undefined,
      aadhaar: values.aadhaar || undefined,
      pan: values.pan || undefined,
      address:
        values.addressLine1 || values.city || values.state || values.pincode
          ? {
              line1: values.addressLine1 ?? "",
              line2: values.addressLine2 || undefined,
              city: values.city ?? "",
              state: values.state ?? "",
              pincode: values.pincode ?? "",
            }
          : undefined,
    };
  }

  async function onSubmit(values: FormValues) {
    await updateMutation.mutateAsync(buildPatch(values));
    toast.success("Profile updated");
  }

  return (
    <PageContainer>
      <PageHeader title="My Profile" description="View and update your BDA citizen profile." />

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Profile Completeness</CardTitle>
            <span className="text-sm font-medium text-primary">{completeness}%</span>
          </div>
        </CardHeader>
        <CardContent>
          <Progress value={completeness} />
          <p className="mt-2 text-xs text-muted-foreground">
            Based on the fields BDA requires for a housing application — keep these up to date to speed up any future
            application.
          </p>
        </CardContent>
      </Card>

      {anyLocked ? (
        <Alert>
          <Info />
          <AlertTitle>Some fields are restricted</AlertTitle>
          <AlertDescription>
            Your verified mobile number, Aadhaar and PAN are identity-verified and can't be self-edited. To correct
            any of these, contact Citizen Support for an assisted correction.
          </AlertDescription>
        </Alert>
      ) : null}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="guardianName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Father's / Spouse's Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dob"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date of Birth</FormLabel>
                    <FormControl>
                      <DatePicker value={field.value} onChange={field.onChange} disabled={(d) => d > new Date()} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Gender</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value}
                        onValueChange={field.onChange}
                        className="flex items-center gap-4 pt-1.5"
                      >
                        {(["male", "female", "other"] as const).map((g) => (
                          <label key={g} className="flex items-center gap-2 text-sm font-normal capitalize">
                            <RadioGroupItem value={g} />
                            {g}
                          </label>
                        ))}
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact & Identity</CardTitle>
              <CardDescription>Fields marked Verified are locked — request an assisted correction to change them.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="mobile"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      Mobile Number
                      {mobileLocked ? (
                        <>
                          <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
                          <span className="text-xs font-normal text-muted-foreground">Verified</span>
                        </>
                      ) : null}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} disabled={mobileLocked} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="aadhaar"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      Aadhaar Number
                      {aadhaarLocked ? (
                        <>
                          <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
                          <span className="text-xs font-normal text-muted-foreground">Verified</span>
                        </>
                      ) : null}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} disabled={aadhaarLocked} placeholder={aadhaarLocked ? undefined : "Not yet added"} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pan"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-1.5">
                      PAN Number
                      {panLocked ? (
                        <>
                          <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
                          <span className="text-xs font-normal text-muted-foreground">Verified</span>
                        </>
                      ) : null}
                    </FormLabel>
                    <FormControl>
                      <Input {...field} disabled={panLocked} placeholder={panLocked ? undefined : "Not yet added"} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Address</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="addressLine1"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Address Line 1</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressLine2"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Address Line 2 (optional)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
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
                name="state"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pincode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PIN Code</FormLabel>
                    <FormControl>
                      <Input {...field} maxLength={6} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Saving…" : "Save Changes"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
