import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { Check, CheckCircle2, Home, ShieldCheck } from "lucide-react";

import { IDENTITIES, useIdentity } from "@/auth/IdentityProvider";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/shared/components/ui/form";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { cn } from "@/shared/lib/utils";
import { citizensGateway, MOCK_OTP_CODE } from "../mocks/gateway";

const CITIZEN_IDENTITY = IDENTITIES.find((i) => i.kind === "citizen")!;

const WIZARD_STEPS = [
  { id: 1, label: "Identity & Contact" },
  { id: 2, label: "Documents" },
  { id: 3, label: "Verify Mobile" },
  { id: 4, label: "Portal Terms" },
  { id: 5, label: "Complete" },
] as const;

const formSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  dob: z.date().optional(),
  // "" = not yet selected, keeps the RadioGroup controlled from its first render.
  gender: z.enum(["", "male", "female", "other"]),
  aadhaar: z.string().optional(),
  pan: z.string().optional(),
  mobile: z.string().regex(/^\d{10}$/, "Enter a valid 10-digit mobile number"),
  email: z.string().email("Enter a valid email address").optional().or(z.literal("")),
  addressLine1: z.string().min(1, "Address is required"),
  addressLine2: z.string().optional(),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  pincode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  informationTrue: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
  termsAccepted: z.boolean().refine((v) => v === true, { message: "Required to continue" }),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  fullName: "",
  dob: undefined,
  gender: "",
  aadhaar: "",
  pan: "",
  mobile: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pincode: "",
  informationTrue: false,
  termsAccepted: false,
};

const STEP_1_FIELDS = [
  "fullName", "dob", "gender", "aadhaar", "pan", "mobile", "email",
  "addressLine1", "addressLine2", "city", "state", "pincode",
] as const;
const STEP_4_FIELDS = ["informationTrue", "termsAccepted"] as const;

function maskMobile(mobile: string): string {
  if (mobile.length < 5) return mobile;
  return `${mobile.slice(0, 2)}${"X".repeat(mobile.length - 5)}${mobile.slice(-3)}`;
}

function formatCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Numbered-circle progress indicator for the registration wizard (F06-001). */
function RegistrationStepper({ currentStep }: { currentStep: number }) {
  return (
    <ol className="flex w-full items-start" aria-label="Registration steps">
      {WIZARD_STEPS.map((step, i) => {
        const isDone = step.id < currentStep;
        const isCurrent = step.id === currentStep;
        const isLast = i === WIZARD_STEPS.length - 1;
        return (
          <li key={step.id} className={cn("flex items-start", !isLast && "flex-1")}>
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  isDone && "bg-primary text-primary-foreground",
                  isCurrent && "bg-primary text-primary-foreground ring-4 ring-primary/20",
                  !isDone && !isCurrent && "bg-muted text-muted-foreground",
                )}
              >
                {isDone ? <Check aria-hidden className="size-4" /> : step.id}
              </span>
              <span
                className={cn(
                  "max-w-20 text-center text-xs font-medium",
                  isCurrent ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </div>
            {!isLast ? (
              <span
                aria-hidden
                className={cn("mx-2 mt-4 h-0.5 flex-1", step.id < currentStep ? "bg-primary" : "bg-border")}
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

type OtpStatus = "idle" | "blocked" | "sent" | "verified";

/**
 * F06-001 — Citizen OTP Registration, staged as a 5-step wizard: identity &
 * contact -> document/photo attachment -> OTP request/verify/resend ->
 * portal-terms acceptance -> acknowledgement. Extracted from the old
 * CitizenLoginPage Register tab. Mock only — no data is persisted beyond the
 * in-memory store and no real OTP is sent (prototype code is `MOCK_OTP_CODE`).
 */
export function RegistrationWizard() {
  const { setIdentity } = useIdentity();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);

  const [photoFiles, setPhotoFiles] = useState<UploadedFile[]>([]);
  const [signatureFiles, setSignatureFiles] = useState<UploadedFile[]>([]);
  const [docsError, setDocsError] = useState<string | null>(null);

  const [otpStatus, setOtpStatus] = useState<OtpStatus>("idle");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const otpMobileRef = useRef<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registrationRef, setRegistrationRef] = useState<string | null>(null);

  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: EMPTY_DEFAULTS });
  const mobile = form.watch("mobile");

  // Editing the mobile after an OTP was sent invalidates that OTP session —
  // otherwise a verified state could carry over to a different number.
  useEffect(() => {
    if (otpMobileRef.current && mobile !== otpMobileRef.current && otpStatus !== "idle") {
      setOtpStatus("idle");
      setOtp("");
      setOtpError(null);
      setSecondsLeft(0);
    }
  }, [mobile, otpStatus]);

  useEffect(() => {
    if (otpStatus !== "sent" || secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [otpStatus, secondsLeft]);

  async function goToStep1Next() {
    const valid = await form.trigger(STEP_1_FIELDS);
    if (valid) setStep(2);
  }

  function goToStep2Next() {
    if (photoFiles.length === 0 || signatureFiles.length === 0) {
      setDocsError("Photograph and signature are both required to continue.");
      return;
    }
    setDocsError(null);
    setStep(3);
  }

  async function handleSendOtp() {
    setIsSendingOtp(true);
    setOtpError(null);
    try {
      const result = await citizensGateway.requestOtp(mobile);
      if (result.alreadyRegistered) {
        setOtpStatus("blocked");
        return;
      }
      otpMobileRef.current = mobile;
      setAttemptsRemaining(result.maxAttempts);
      setSecondsLeft(result.expiresInSeconds);
      setOtpStatus("sent");
      setOtp("");
      toast.success(`OTP sent to ${maskMobile(mobile)}`);
    } finally {
      setIsSendingOtp(false);
    }
  }

  async function handleVerifyOtp() {
    setIsVerifyingOtp(true);
    setOtpError(null);
    try {
      const result = await citizensGateway.verifyOtp(mobile, otp);
      setAttemptsRemaining(result.attemptsRemaining);
      if (result.success) {
        setOtpStatus("verified");
        toast.success("Mobile number verified");
      } else if (result.attemptsRemaining <= 0) {
        setOtpError("No attempts remaining — request a new OTP to try again.");
      } else {
        setOtpError(
          `Incorrect OTP. ${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? "" : "s"} remaining.`,
        );
      }
    } finally {
      setIsVerifyingOtp(false);
    }
  }

  async function handleStep4Continue() {
    const valid = await form.trigger(STEP_4_FIELDS);
    if (!valid) return;
    setIsSubmitting(true);
    try {
      const values = form.getValues();
      const { referenceId } = await citizensGateway.register({
        name: values.fullName,
        dob: values.dob ? format(values.dob, "yyyy-MM-dd") : undefined,
        gender: values.gender || undefined,
        aadhaar: values.aadhaar || undefined,
        pan: values.pan || undefined,
        mobile: values.mobile,
        email: values.email || undefined,
        address: {
          line1: values.addressLine1,
          line2: values.addressLine2 || undefined,
          city: values.city,
          state: values.state,
          pincode: values.pincode,
        },
      });
      setRegistrationRef(referenceId);
      setStep(5);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleGoToPortal() {
    setIdentity(CITIZEN_IDENTITY);
    navigate("/portal");
  }

  const otpWindowExpired = otpStatus === "sent" && secondsLeft <= 0;
  const canResend = otpStatus === "sent" && (otpWindowExpired || attemptsRemaining <= 0);

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-gradient-primary p-6">
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-white/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-white/10 blur-3xl" />

      <Card className="relative w-full max-w-2xl shadow-xl">
        <CardHeader>
          <div className="flex size-10 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground">
            <Home className="size-5" />
          </div>
          <CardTitle className="mt-2">Register for the Citizen Portal</CardTitle>
          <CardDescription>
            Complete your identity, documents, and mobile verification to activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <RegistrationStepper currentStep={step} />

          <Form {...form}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
              }}
              className="flex flex-col gap-4"
            >
              {step === 1 ? (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="As per ID proof" {...field} />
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
                            <RadioGroup value={field.value} onValueChange={field.onChange} className="flex items-center gap-4 pt-1.5">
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
                      control={form.control}
                      name="aadhaar"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Aadhaar Number</FormLabel>
                          <FormControl>
                            <Input placeholder="XXXX-XXXX-XXXX" {...field} />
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
                          <FormLabel>PAN Number</FormLabel>
                          <FormControl>
                            <Input placeholder="ABCPK1234E" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="mobile"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mobile Number</FormLabel>
                          <FormControl>
                            <Input inputMode="numeric" placeholder="98XXXXXXXX" {...field} />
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
                            <Input type="email" placeholder="you@example.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <p className="text-sm font-medium">Address</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                            <Input maxLength={6} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button type="button" onClick={goToStep1Next}>Continue →</Button>
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">
                      Photograph<span className="text-destructive"> *</span>
                    </p>
                    <FileUpload
                      files={photoFiles}
                      onChange={setPhotoFiles}
                      multiple={false}
                      accept="image/*"
                      label="Drag & drop a passport-size photo, or click to browse"
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">
                      Signature<span className="text-destructive"> *</span>
                    </p>
                    <FileUpload
                      files={signatureFiles}
                      onChange={setSignatureFiles}
                      multiple={false}
                      accept="image/*"
                      label="Drag & drop a scanned signature, or click to browse"
                    />
                  </div>
                  {docsError ? <p className="text-sm text-destructive">{docsError}</p> : null}
                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setStep(1)}>← Back</Button>
                    <Button type="button" onClick={goToStep2Next}>Continue →</Button>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <FormLabel>Mobile Number</FormLabel>
                    <Input value={mobile} disabled />
                  </div>

                  {otpStatus === "blocked" ? (
                    <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
                      <p className="text-sm">
                        An account may already exist for this mobile number. Please sign in instead of registering again.
                      </p>
                      <Button asChild variant="outline" className="self-start">
                        <Link to="/citizen/login">Go to Login</Link>
                      </Button>
                    </div>
                  ) : otpStatus === "idle" ? (
                    <Button type="button" onClick={handleSendOtp} disabled={isSendingOtp}>
                      {isSendingOtp ? "Sending…" : "Send OTP"}
                    </Button>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="otp">One-Time Password</FormLabel>
                        <Input
                          id="otp"
                          inputMode="numeric"
                          placeholder="6-digit code"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          disabled={otpStatus === "verified"}
                        />
                      </div>

                      {otpStatus === "verified" ? (
                        <p className="flex items-center gap-1.5 text-sm text-badge-full">
                          <ShieldCheck aria-hidden className="size-4" /> Mobile number verified
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {otpWindowExpired
                            ? "OTP expired — request a new one."
                            : `Code expires in ${formatCountdown(secondsLeft)} · ${attemptsRemaining} of 3 attempts remaining.`}
                        </p>
                      )}
                      {otpError ? <p className="text-sm text-destructive">{otpError}</p> : null}

                      {otpStatus !== "verified" ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button
                            type="button"
                            onClick={handleVerifyOtp}
                            disabled={isVerifyingOtp || !otp || otpWindowExpired || attemptsRemaining <= 0}
                          >
                            {isVerifyingOtp ? "Verifying…" : "Verify"}
                          </Button>
                          <Button type="button" variant="outline" onClick={handleSendOtp} disabled={!canResend || isSendingOtp}>
                            {isSendingOtp ? "Sending…" : "Resend OTP"}
                          </Button>
                        </div>
                      ) : null}

                      <p className="text-center text-xs text-muted-foreground">
                        Prototype OTP — use {MOCK_OTP_CODE} (no real SMS is sent).
                      </p>
                    </div>
                  )}

                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setStep(2)}>← Back</Button>
                    <Button type="button" onClick={() => setStep(4)} disabled={otpStatus !== "verified"}>
                      Continue →
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 4 ? (
                <div className="flex flex-col gap-4">
                  <FormField
                    control={form.control}
                    name="informationTrue"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start gap-2.5">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <div className="flex flex-col gap-1">
                          <FormLabel className="font-normal">
                            I declare that the information provided above is true and correct to the best of my knowledge.
                          </FormLabel>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="termsAccepted"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start gap-2.5">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <div className="flex flex-col gap-1">
                          <FormLabel className="font-normal">
                            I accept the BDA Citizen Portal{" "}
                            <span className="text-primary underline underline-offset-2">terms & conditions</span>.
                          </FormLabel>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-between pt-2">
                    <Button type="button" variant="outline" onClick={() => setStep(3)}>← Back</Button>
                    <Button type="button" onClick={handleStep4Continue} disabled={isSubmitting}>
                      {isSubmitting ? "Submitting…" : "Submit Registration"}
                    </Button>
                  </div>
                </div>
              ) : null}

              {step === 5 ? (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <CheckCircle2 aria-hidden className="size-12 text-badge-full" />
                  <p className="text-lg font-semibold">Registration Complete</p>
                  <p className="text-sm text-muted-foreground">
                    Your citizen account has been created and your mobile number is verified.
                  </p>
                  {registrationRef ? (
                    <p className="text-sm">
                      Registration reference: <span className="font-mono font-medium">{registrationRef}</span>
                    </p>
                  ) : null}
                  <Button onClick={handleGoToPortal} className="mt-2">Go to Citizen Portal</Button>
                </div>
              ) : null}
            </form>
          </Form>

          {step < 5 ? (
            <p className="text-center text-xs text-muted-foreground">
              Mock registration — no real documents, OTP, or SMS (prototype).
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="absolute bottom-6 flex flex-col items-center gap-1 text-primary-foreground/80">
        <Link to="/" className="text-sm hover:underline">← Back to home</Link>
        <Link to="/citizen/login" className="text-xs hover:underline">Already have an account? Login</Link>
      </div>
    </div>
  );
}
