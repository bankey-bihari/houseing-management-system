import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Landmark, ShieldCheck, UserRoundX } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Separator } from "@/shared/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { formatRupees } from "@/shared/lib/format";
import { totalCost } from "@/domain/calculations";

import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { applicationsGateway, bookingsGateway } from "../mocks/gateway";
import { BookingWizardLayout } from "../components/BookingWizardLayout";
import { useApplicationParkingSlots } from "../hooks/useApplicationParkingSlots";

type RegularPlan = "full" | "half";

/** F07-004 / F08-002 — wizard step 4: pay the booking amount. The choice on
 * offer here is driven entirely by step 1's financing mode — Regular Booking
 * gets Full/Half, Home Loan Booking gets the bank-loan panel. */
export function PaymentStep() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();

  const [plan, setPlan] = useState<RegularPlan>("full");
  const [bankName, setBankName] = useState("");
  const [loanAmount, setLoanAmount] = useState<number | undefined>(undefined);

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", "draft", identity.citizenId, unitId],
    queryFn: () => applicationsGateway.getOrCreateDraft(identity.citizenId!, unitId!),
    enabled: !!identity.citizenId && !!unitId,
  });
  const { data: existingBooking, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", "byApplication", application?.id],
    queryFn: () => bookingsGateway.getByApplicationId(application!.id),
    enabled: !!application,
  });
  const { parkingSlots, parkingTotal } = useApplicationParkingSlots(application?.id);

  useEffect(() => {
    if (!application || !unitId) return;
    // Reached directly (bookmark/back button) before Review was ever
    // submitted — there's nothing to pay against yet.
    if (application.status === "draft") {
      navigate(`/portal/applications/new/${unitId}/review`, { replace: true });
      return;
    }
    // Already paid — don't let a second payment attempt be raised.
    if (existingBooking) {
      navigate(`/portal/applications/new/${unitId}/confirmed`, { replace: true });
    }
  }, [application, existingBooking, unitId, navigate]);

  useEffect(() => {
    if (unit && loanAmount === undefined) setLoanAmount(totalCost(unit.pricing));
  }, [unit, loanAmount]);

  const isHomeLoan = application?.financingMode === "home-loan";

  const payMutation = useMutation({
    mutationFn: () => {
      const method: "full" | "half" | "bank-loan" = isHomeLoan ? "bank-loan" : plan;
      return bookingsGateway.createWithPayment({
        applicationId: application!.id,
        unitId: unit!.id,
        citizenId: identity.citizenId!,
        bookingAmount,
        method,
        bankName: isHomeLoan ? bankName || undefined : undefined,
        loanAmount: isHomeLoan ? loanAmount : undefined,
        parkingSlotIds: application!.parkingSlotIds,
      });
    },
    onSuccess: async () => {
      await unitsGateway.update(unit!.id, { status: "booked" });
      toast.success("Payment successful — booking confirmed");
      navigate(`/portal/applications/new/${unitId}/confirmed`);
    },
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen applicant view"
          description="The booking wizard is completed by the logged-in citizen — switch to the Citizen identity to view this step."
        />
      </PageContainer>
    );
  }

  if (
    loadingUnit ||
    loadingApplication ||
    loadingBooking ||
    !unit ||
    !application ||
    application.status === "draft" ||
    existingBooking
  ) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  const unitBookingAmount = unit.pricing.bookingAmount;
  const bookingAmount = unitBookingAmount + parkingTotal;
  const amountPayableNow = isHomeLoan ? bookingAmount : plan === "half" ? Math.round(bookingAmount / 2) : bookingAmount;
  const remaining = bookingAmount - amountPayableNow;
  const editHref = `/portal/applications/new/${unitId}/review`;

  return (
    <BookingWizardLayout currentStep={4} unit={unit} project={project} applicationId={application.id}>
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>1. Payment Method</CardTitle>
            <CardDescription>
              {isHomeLoan
                ? "You chose Home Loan Booking in Step 1 — the booking amount is settled through your bank."
                : "You chose Regular Booking in Step 1 — pay the booking amount in full or split it in half."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isHomeLoan ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start gap-3 rounded-lg border border-primary bg-accent p-4">
                  <Landmark aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-medium">Bank Loan</p>
                    <p className="text-xs text-muted-foreground">
                      The booking amount is paid on your behalf as part of your bank's loan disbursal. Enter your
                      bank details below to proceed — you can raise a formal NOC request from Bank Loan / NOC
                      Management once your booking is confirmed.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="bankName">Bank Name</Label>
                    <Input
                      id="bankName"
                      placeholder="e.g. State Bank of India"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="loanAmount">Sanctioned Loan Amount</Label>
                    <Input
                      id="loanAmount"
                      type="number"
                      min={0}
                      value={loanAmount ?? ""}
                      onChange={(e) => setLoanAmount(e.target.value ? Number(e.target.value) : undefined)}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <RadioGroup value={plan} onValueChange={(v) => setPlan(v as RegularPlan)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    { value: "full" as const, title: "Full Payment", amount: bookingAmount, note: "Settle the entire booking amount now." },
                    { value: "half" as const, title: "Half Payment", amount: Math.round(bookingAmount / 2), note: "Pay half now — the rest is added to your dues." },
                  ]
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className={
                      "flex cursor-pointer items-start gap-3 rounded-lg border p-4 " +
                      (plan === opt.value ? "border-primary bg-accent" : "border-border hover:bg-accent/50")
                    }
                  >
                    <RadioGroupItem value={opt.value} className="mt-0.5" />
                    <span>
                      <span className="block text-sm font-medium">{opt.title}</span>
                      <span className="block font-tabular text-sm text-primary">{formatRupees(opt.amount)}</span>
                      <span className="text-xs text-muted-foreground">{opt.note}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Payment Summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 font-tabular text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Unit Booking Amount</span>
              <span>{formatRupees(unitBookingAmount)}</span>
            </div>
            {parkingSlots.length > 0 ? (
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Parking ({parkingSlots.length} slot{parkingSlots.length > 1 ? "s" : ""})
                </span>
                <span>{formatRupees(parkingTotal)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-muted-foreground">{isHomeLoan ? "Settled via bank" : "Payable now"}</span>
              <span className="font-semibold">{formatRupees(amountPayableNow)}</span>
            </div>
            {!isHomeLoan && remaining > 0 ? (
              <div className="flex justify-between text-muted-foreground">
                <span>Remaining (added to dues)</span>
                <span>{formatRupees(remaining)}</span>
              </div>
            ) : null}
            <Separator className="my-2" />
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
              This is a demo checkout — no real payment gateway or card details are involved.
            </p>
          </CardContent>
        </Card>

        {payMutation.isError ? (
          <Alert variant="destructive">
            <AlertTitle>Payment could not be completed</AlertTitle>
            <AlertDescription>Please try again.</AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <Button asChild variant="outline" type="button">
            <Link to={editHref}>← Back</Link>
          </Button>
          <Button onClick={() => payMutation.mutate()} disabled={payMutation.isPending}>
            {payMutation.isPending ? "Processing…" : `Pay ${formatRupees(amountPayableNow)} Now →`}
          </Button>
        </div>
      </div>
    </BookingWizardLayout>
  );
}
