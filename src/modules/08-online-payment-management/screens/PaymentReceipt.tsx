import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, Download, FileQuestion, ShieldOff } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { MODULE_META } from "@/auth/permissions.config";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { formatRupees } from "@/shared/lib/format";
import type { PaymentDue } from "@/domain/types";
import { receiptGateway } from "../mocks/gateway";

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

/** F08-003 — Payment Receipts & History: preview/download for one settled payment, plus its reprint/download audit trail. */
export function PaymentReceipt() {
  const { paymentId } = useParams<{ paymentId: string }>();
  const { identity } = useIdentity();
  const permission = usePermission("08");
  const queryClient = useQueryClient();

  const { data: record, isLoading } = useQuery({
    queryKey: ["paymentReceipts", paymentId],
    queryFn: () => receiptGateway.get(paymentId!),
    enabled: !!paymentId,
  });

  const downloadMutation = useMutation({
    mutationFn: () => receiptGateway.recordDownload(paymentId!, identity.label),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["paymentReceipts", paymentId] });
      toast.success("Downloading receipt…");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const backHref = identity.kind === "citizen" ? `/portal/${MODULE_META["08"].path}` : `/console/${MODULE_META["08"].path}`;
  const backAction = (
    <Button asChild variant="outline" size="sm">
      <Link to={backHref}>
        <ArrowLeft />
        Back
      </Link>
    </Button>
  );

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Online Payment Management"
          description="Your current identity doesn't have access to payment receipts."
        />
      </PageContainer>
    );
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record || !record.booking) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Receipt not found"
          description={`No payment attempt exists with reference ${paymentId ?? ""}.`}
          action={backAction}
        />
      </PageContainer>
    );
  }

  const { attempt, due, booking, application } = record;

  // "Citizen-owned receipt access only" — F08-003 Security.
  if (identity.kind === "citizen" && booking.citizenId !== identity.citizenId) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Not your receipt"
          description="You can only view receipts issued against your own bookings."
          action={backAction}
        />
      </PageContainer>
    );
  }

  const isSettled = attempt.status === "success";
  const history = attempt.receiptHistory ?? [];
  const receiptNo = attempt.settledAt
    ? `BDA/RCPT/${new Date(attempt.settledAt).getFullYear()}/${attempt.id.replace("PAY-", "")}`
    : undefined;

  return (
    <PageContainer>
      <PageHeader
        title={`Payment Receipt — ${attempt.id}`}
        description="Preview, download, and reprint history for a settled payment — F08-003."
        actions={backAction}
      />

      {!isSettled ? (
        <EmptyState
          icon={FileQuestion}
          title={attempt.status === "pending" ? "Payment still processing" : "Receipt not available"}
          description={
            attempt.status === "pending"
              ? "This payment hasn't settled yet — a receipt is issued only once it succeeds."
              : "This payment attempt failed, so no receipt was issued — receipts are issued only for successful settled payments."
          }
        />
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <CardTitle className="text-base">Receipt Preview</CardTitle>
                <Badge variant="create">Settled</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-border bg-muted/30 p-6">
                <div className="text-center">
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Bangalore Development Authority
                  </p>
                  <h2 className="mt-1 text-lg font-semibold">Payment Receipt</h2>
                </div>

                <Separator className="my-4" />

                <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
                  <dt className="text-muted-foreground">Receipt No.</dt>
                  <dd className="font-medium">{receiptNo ?? "—"}</dd>
                  <dt className="text-muted-foreground">Payment Date</dt>
                  <dd className="font-medium">
                    {attempt.settledAt ? format(new Date(attempt.settledAt), "d MMM yyyy, h:mm a") : "—"}
                  </dd>
                  <dt className="text-muted-foreground">Booking No.</dt>
                  <dd className="font-medium">{booking.id}</dd>
                  <dt className="text-muted-foreground">Applicant</dt>
                  <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
                  <dt className="text-muted-foreground">Payment Head</dt>
                  <dd className="font-medium">{due ? HEAD_LABEL[due.head] : "—"}</dd>
                  <dt className="text-muted-foreground">Gateway Reference</dt>
                  <dd className="font-medium">{attempt.gatewayRef ?? "—"}</dd>
                  <dt className="text-muted-foreground">Payment Method</dt>
                  <dd className="font-medium capitalize">{attempt.method.replace("-", " ")}</dd>
                  <dt className="text-muted-foreground">Amount Paid</dt>
                  <dd className="font-tabular font-medium">{formatRupees(attempt.amount)}</dd>
                </dl>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={() => downloadMutation.mutate()} disabled={downloadMutation.isPending}>
                <Download />
                {history.length === 0 ? "Download Receipt" : "Download Again"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Download / Reprint History</CardTitle>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Not yet downloaded.</p>
              ) : (
                <div className="flex flex-col divide-y divide-border">
                  {history.map((event) => (
                    <div key={event.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                      <div className="flex items-center gap-2">
                        <Badge variant={event.type === "issue" ? "create" : "outline"}>
                          {event.type === "issue" ? "Issued" : "Reprint"}
                        </Badge>
                        <span className="text-sm font-medium">{event.downloadedBy}</span>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {format(new Date(event.downloadedAt), "d MMM yyyy, h:mm a")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  );
}
