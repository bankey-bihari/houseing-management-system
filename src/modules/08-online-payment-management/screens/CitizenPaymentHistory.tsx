import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { CreditCard, Receipt as ReceiptIcon, UserRoundX, Wallet } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { outstandingBalance } from "@/domain/calculations";
import type { PaymentAttempt, PaymentDue } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { formatRupees } from "@/shared/lib/format";
import { checkoutGateway, historyGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "create" | "destructive";

const HEAD_LABEL: Record<PaymentDue["head"], string> = {
  "booking-amount": "Booking Amount",
  gst: "GST",
  registration: "Registration Charges",
  maintenance: "Maintenance Charges",
  other: "Other Charges",
};

const STATUS_LABEL: Record<PaymentAttempt["status"], string> = {
  pending: "Processing",
  success: "Success",
  failed: "Failed",
};

const STATUS_BADGE: Record<PaymentAttempt["status"], BadgeVariant> = {
  pending: "outline",
  success: "create",
  failed: "destructive",
};

/** F08-003 — Citizen: Payment History. Outstanding dues (quick pay-now) plus every payment attempt across the citizen's own bookings. */
export function CitizenPaymentHistory() {
  const { identity } = useIdentity();

  const eligibleDuesQuery = useQuery({
    queryKey: ["checkout", "eligibleDues", identity.citizenId],
    queryFn: () => checkoutGateway.listEligibleDues(identity.citizenId!),
    enabled: !!identity.citizenId,
  });
  const historyQuery = useQuery({
    queryKey: ["paymentHistory", identity.citizenId],
    queryFn: () => historyGateway.listByCitizen(identity.citizenId!),
    enabled: !!identity.citizenId,
  });

  if (identity.kind !== "citizen") {
    return (
      <PageContainer>
        <EmptyState
          icon={UserRoundX}
          title="Citizen payment history"
          description="Personal payment history is scoped to the logged-in citizen — switch to the Citizen identity to view this screen."
        />
      </PageContainer>
    );
  }

  const isLoading = eligibleDuesQuery.isLoading || historyQuery.isLoading;
  const outstandingDues = eligibleDuesQuery.data ?? [];
  const attempts = historyQuery.data ?? [];

  return (
    <PageContainer>
      <PageHeader
        title="My Payments"
        description="Outstanding dues and your personal payment history — F08-003."
        actions={
          <Button asChild size="sm">
            <Link to="checkout">
              <CreditCard aria-hidden />
              Pay Now
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : outstandingDues.length === 0 && attempts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No payments yet"
          description="Once a due is raised against one of your bookings, it'll show up here."
        />
      ) : (
        <>
          {outstandingDues.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Outstanding Dues</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {outstandingDues.map(({ due, booking }) => (
                  <div
                    key={due.id}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border p-3"
                  >
                    <div>
                      <p className="font-medium">{HEAD_LABEL[due.head]}</p>
                      <p className="text-sm text-muted-foreground">
                        Booking {booking.id} · Due {format(new Date(due.dueDate), "d MMM yyyy")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="font-tabular text-sm font-semibold">{formatRupees(outstandingBalance(due))}</p>
                      <Button asChild size="sm">
                        <Link to={`checkout/${due.id}`}>Pay Now</Link>
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Payment History</CardTitle>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No payment attempts yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Booking</TableHead>
                      <TableHead>Payment Head</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Receipt</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attempts.map(({ attempt, due, booking }) => (
                      <TableRow key={attempt.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {format(new Date(attempt.initiatedAt), "d MMM yyyy, h:mm a")}
                        </TableCell>
                        <TableCell className="font-medium">{booking.id}</TableCell>
                        <TableCell>{due ? HEAD_LABEL[due.head] : "—"}</TableCell>
                        <TableCell className="font-tabular">{formatRupees(attempt.amount)}</TableCell>
                        <TableCell>
                          <Badge variant={STATUS_BADGE[attempt.status]}>{STATUS_LABEL[attempt.status]}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {attempt.status === "success" ? (
                            <Button asChild variant="ghost" size="sm">
                              <Link to={`receipts/${attempt.id}`}>
                                <ReceiptIcon aria-hidden />
                                View
                              </Link>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </PageContainer>
  );
}
