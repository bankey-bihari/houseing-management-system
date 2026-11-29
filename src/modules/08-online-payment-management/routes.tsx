import type { RouteObject } from "react-router-dom";
import { useIdentity } from "@/auth/IdentityProvider";
import { Placeholder } from "./screens/Placeholder";
import { PaymentDuesLedger } from "./screens/PaymentDuesLedger";
import { Checkout } from "./screens/Checkout";
import { PaymentReceipt } from "./screens/PaymentReceipt";
import { CitizenPaymentHistory } from "./screens/CitizenPaymentHistory";
import { PaymentAttemptHistory } from "./screens/PaymentAttemptHistory";
import { DueReminderQueue } from "./screens/DueReminderQueue";
import { ReconciliationView } from "./screens/ReconciliationView";

/** This module's routes are mounted at both `/console/payments` (officer)
 * and `/portal/payments` (citizen) — the index route branches on identity so
 * each shell lands on its own screen: the Payment Dues Ledger register
 * (F08-001) for officers, personal Payment History (F08-003) for citizens —
 * Pay Now (F08-002) is one tap away from there via `checkout`. */
function PaymentsIndex() {
  const { identity } = useIdentity();
  return identity.kind === "citizen" ? <CitizenPaymentHistory /> : <PaymentDuesLedger />;
}

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <PaymentsIndex /> },
  { path: "checkout", element: <Checkout /> },
  { path: "checkout/:dueId", element: <Checkout /> },
  { path: "receipts/:paymentId", element: <PaymentReceipt /> },
  { path: "attempts", element: <PaymentAttemptHistory /> },
  { path: "reminders", element: <DueReminderQueue /> },
  { path: "reconciliation", element: <ReconciliationView /> },
  { path: "*", element: <Placeholder /> },
];
