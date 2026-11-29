import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, Receipt, ShieldCheck, UserRoundX, XCircle } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { MODULE_META } from "@/auth/permissions.config";
import { outstandingBalance } from "@/domain/calculations";
import type { PaymentAttempt, PaymentDue } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Separator } from "@/shared/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { formatRupees } from "@/shared/lib/format";
import { checkoutGateway } from "../mocks/gateway";

// Simulates Module 13's return latency — long enough that "processing" reads
// as a real, visible state rather than a flash between click and outcome
// (CLAUDE.md / F08-002's "Business Rule": BHMS never marks success on its own).
const MOCK_GATEWAY_DELAY_MS = 1800;

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

/** F08-002 — Citizen: Checkout / Pay Now. Due selection, payable summary, mock gateway handoff, and a real pending → success/failed status. */
export function Checkout() {
  const { identity } = useIdentity();
  const { dueId: paramDueId } = useParams<{ dueId?: string }>();
  const queryClient = useQueryClient();

  const [selectedDueId, setSelectedDueId] = useState<string | undefined>(paramDueId);
  const [attempt, setAttempt] = useState<PaymentAttempt | undefined>(undefined);
  const resolveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(resolveTimer.current), []);

  const eligibleDuesQuery = useQuery({
    queryKey: ["checkout", "eligibleDues", identity.citizenId],
    queryFn: () => checkoutGateway.listEligibleDues(identity.citizenId!),
    enabled: !!identity.citizenId && !selectedDueId,
  });

  const selectedDueQuery = useQuery({
    queryKey: ["checkout", "due", selectedDueId],
    queryFn: () => checkoutGateway.getDue(selectedDueId!),
    enabled: !!selectedDueId,
  });

  const resolveMutation = useMutation({
    mutationFn: (attemptId: string) => checkoutGateway.resolve(attemptId),
    onSuccess: (resolved) => {
      setAttempt(resolved);
      queryClient.invalidateQueries({ queryKey: ["checkout"] });
      queryClient.invalidateQueries({ queryKey: ["paymentDues"] });
      if (resolved.status === "success") toast.success("Payment successful");
      else toast.error("Payment failed — no amount has been deducted");
    },
  });

  const initiateMutation = useMutation({
    mutationFn: (dueId: string) => checkoutGateway.initiate(dueId),
    onSuccess: (created) => {
      setAttempt(created);
      resolveTimer.current = setTimeout(() => resolveMutation.mutate(created.id), MOCK_GATEWAY_DELAY_MS);
    },
    onError: () => toast.error("Could not start checkout — please try again"),
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen checkout"
          description="Online payment checkout is completed by the logged-in citizen — switch to the Citizen identity to view this screen."
        />
      </PageContainer>
    );
  }

  const startOver = () => {
    clearTimeout(resolveTimer.current);
    setAttempt(undefined);
    setSelectedDueId(undefined);
  };

  const retry = () => {
    setAttempt(undefined);
    if (selectedDueId) initiateMutation.mutate(selectedDueId);
  };

  // ---- Step 1: due selection --------------------------------------------
  if (!selectedDueId) {
    return (
      <PageContainer>
        <PageHeader title="Pay Now" description="Select an outstanding due to pay online — F08-002." />
        {eligibleDuesQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !eligibleDuesQuery.data || eligibleDuesQuery.data.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="You're all caught up"
            description="There's nothing outstanding against your bookings right now."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {eligibleDuesQuery.data.map(({ due, booking }) => {
              const balance = outstandingBalance(due);
              return (
                <Card key={due.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div>
                      <p className="font-medium">{HEAD_LABEL[due.head]}</p>
                      <p className="text-sm text-muted-foreground">
                        Booking {booking.id} · Due {new Date(due.dueDate).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <p className="font-tabular text-sm font-semibold">{formatRupees(balance)}</p>
                      <Button size="sm" onClick={() => setSelectedDueId(due.id)}>
                        <CreditCard aria-hidden />
                        Pay Now
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </PageContainer>
    );
  }

  if (selectedDueQuery.isLoading || !selectedDueQuery.data) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </PageContainer>
    );
  }

  const { due, booking } = selectedDueQuery.data;
  const amount = outstandingBalance(due);

  // ---- Step 4: processing — a real, visible state, not a flash ----------
  if (attempt?.status === "pending") {
    return (
      <PageContainer>
        <PageHeader title="Pay Now" description="Checkout handoff, payable summary, and payment status — F08-002." />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Loader2 aria-hidden className="size-10 animate-spin text-primary" />
            <p className="text-base font-medium">Processing your payment…</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              We've handed off to the payment gateway and are waiting for it to confirm. This can take a few
              seconds — please don't close this page.
            </p>
            <Badge variant="outline">Attempt {attempt.id}</Badge>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  // ---- Step 5: final status ----------------------------------------------
  if (attempt?.status === "success") {
    return (
      <PageContainer>
        <PageHeader title="Pay Now" description="Checkout handoff, payable summary, and payment status — F08-002." />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <CheckCircle2 aria-hidden className="size-10 text-badge-full" />
            <p className="text-base font-medium">Payment successful</p>
            <p className="text-sm text-muted-foreground">
              {formatRupees(attempt.amount)} paid toward {HEAD_LABEL[due.head]} for booking {booking.id}.
            </p>
            <p className="text-xs text-muted-foreground">Gateway reference: {attempt.gatewayRef}</p>
            <div className="mt-2 flex gap-2">
              <Button variant="outline" onClick={startOver}>
                Back to Pay Now
              </Button>
              <Button asChild>
                <Link to={`/portal/${MODULE_META["08"].path}/receipts/${attempt.id}`}>
                  <Receipt aria-hidden />
                  View Receipt
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  if (attempt?.status === "failed") {
    return (
      <PageContainer>
        <PageHeader title="Pay Now" description="Checkout handoff, payable summary, and payment status — F08-002." />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <XCircle aria-hidden className="size-10 text-destructive" />
            <p className="text-base font-medium">Payment failed</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              The gateway couldn't confirm this payment and no amount was deducted. You can retry, or come back
              later.
            </p>
            <div className="mt-2 flex gap-2">
              <Button variant="outline" onClick={startOver}>
                Choose a different due
              </Button>
              <Button onClick={retry}>Retry Payment</Button>
            </div>
          </CardContent>
        </Card>
      </PageContainer>
    );
  }

  // ---- Steps 2-3: payable summary + gateway handoff -----------------------
  return (
    <PageContainer>
      <PageHeader title="Pay Now" description="Checkout handoff, payable summary, and payment status — F08-002." />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payable Summary</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 font-tabular text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Booking</span>
            <span>{booking.id}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment Head</span>
            <span>{HEAD_LABEL[due.head]}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Payable</span>
            <span>{formatRupees(due.totalPayable)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Already Paid</span>
            <span>{formatRupees(due.paidAmount)}</span>
          </div>
          <Separator className="my-1" />
          <div className="flex justify-between text-base">
            <span className="font-medium">Payable Now</span>
            <span className="font-semibold text-primary">{formatRupees(amount)}</span>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden className="size-3.5 text-badge-full" />
            This is a demo checkout — no real payment gateway or card details are involved.
          </p>
        </CardContent>
      </Card>

      {initiateMutation.isError ? (
        <Card className="border-destructive/50">
          <CardContent className="flex items-center gap-2 py-4 text-sm text-destructive">
            <AlertTriangle aria-hidden className="size-4 shrink-0" />
            Could not start checkout — please try again.
          </CardContent>
        </Card>
      ) : null}

      <div className="flex items-center justify-between border-t border-border pt-6">
        <Button type="button" variant="outline" onClick={startOver}>
          ← Choose a different due
        </Button>
        <Button onClick={() => initiateMutation.mutate(selectedDueId)} disabled={initiateMutation.isPending}>
          {initiateMutation.isPending ? "Starting checkout…" : `Pay ${formatRupees(amount)} Now →`}
        </Button>
      </div>
    </PageContainer>
  );
}
