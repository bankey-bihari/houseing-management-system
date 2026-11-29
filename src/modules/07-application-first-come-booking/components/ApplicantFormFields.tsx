import { z } from "zod";
import { ShieldCheck } from "lucide-react";

import { Input } from "@/shared/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";

/**
 * Shared applicant identity + address fields — F07-001's Applicant Details
 * step and F07-002's officer-assisted entry both capture the same shape,
 * they just differ on whether mobile/aadhaar/pan are locked (citizen's own
 * OTP-verified profile) or editable (officer keying them in from documents).
 */
export const applicantFieldsSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  guardianName: z.string().optional(),
  dob: z.date().optional(),
  // "" = not yet selected — keeps the RadioGroup a controlled component from
  // its very first render (an undefined -> defined jump on a Radix radio's
  // hidden native input trips React's uncontrolled/controlled warning).
  gender: z.enum(["", "male", "female", "other"]),
  mobile: z.string().min(1, "Mobile number is required"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  aadhaar: z.string().optional(),
  pan: z.string().optional(),
  addressLine1: z.string().min(1, "Address is required"),
  addressLine2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
});

export type ApplicantFieldValues = z.infer<typeof applicantFieldsSchema>;

export const APPLICANT_FIELDS_EMPTY_DEFAULTS: ApplicantFieldValues = {
  fullName: "",
  guardianName: "",
  dob: undefined,
  gender: "",
  mobile: "",
  email: "",
  aadhaar: "",
  pan: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
};

export function ApplicantFormFields({
  control,
  lockVerifiedFields = false,
  applicantTitle = "Applicant Details",
  applicantDescription,
  addressTitle = "Address",
}: {
  // Callers pass their own screen-specific form's `control` (always a
  // superset of ApplicantFieldValues via applicantFieldsSchema.extend()).
  // react-hook-form's Control<T> is invariant enough that no single generic
  // signature here accepts every caller's concrete FormValues, so this
  // stays untyped at the boundary — each caller's own zod schema is what
  // actually enforces the field shape.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: any;
  /** Citizen wizard: mobile/aadhaar/pan came from the OTP-verified profile and stay read-only. Officer entry: same fields, but the officer types them in, so they stay editable. */
  lockVerifiedFields?: boolean;
  applicantTitle?: string;
  applicantDescription?: string;
  addressTitle?: string;
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{applicantTitle}</CardTitle>
          {applicantDescription ? <CardDescription>{applicantDescription}</CardDescription> : null}
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={control}
            name="fullName"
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
            control={control}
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
            control={control}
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
            control={control}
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
          <FormField
            control={control}
            name="mobile"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-1.5">
                  Mobile Number
                  {lockVerifiedFields ? (
                    <>
                      <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
                      <span className="text-xs font-normal text-muted-foreground">Verified</span>
                    </>
                  ) : null}
                </FormLabel>
                <FormControl>
                  <Input {...field} disabled={lockVerifiedFields} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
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
            control={control}
            name="aadhaar"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-1.5">
                  Aadhaar Number
                  {lockVerifiedFields ? <ShieldCheck aria-hidden className="size-3.5 text-badge-full" /> : null}
                </FormLabel>
                <FormControl>
                  <Input {...field} disabled={lockVerifiedFields} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="pan"
            render={({ field }) => (
              <FormItem>
                <FormLabel>PAN Number</FormLabel>
                <FormControl>
                  <Input {...field} disabled={lockVerifiedFields} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{addressTitle}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={control}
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
            control={control}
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
            control={control}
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
            control={control}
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
            control={control}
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
    </>
  );
}
