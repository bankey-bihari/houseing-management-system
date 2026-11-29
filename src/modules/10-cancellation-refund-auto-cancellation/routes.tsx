import type { RouteObject } from "react-router-dom";
import { useIdentity } from "@/auth/IdentityProvider";
import { Placeholder } from "./screens/Placeholder";
import { CancellationRequest } from "./screens/CancellationRequest";
import { CancellationApprovalWorklist } from "./screens/CancellationApprovalWorklist";
import { RefundWorklist } from "./screens/RefundWorklist";
import { RefundProcessing } from "./screens/RefundProcessing";
import { InventoryReleaseQueue } from "./screens/InventoryReleaseQueue";

/**
 * This module's routes are mounted at both `/console/cancellations` (officer)
 * and `/portal/cancellations` (citizen) — the index route branches by
 * identity: citizens get F10-001's request form, every other (non-citizen)
 * identity gets the F10-001 approval worklist.
 */
function CancellationsIndex() {
  const { identity } = useIdentity();
  return identity.kind === "citizen" ? <CancellationRequest /> : <CancellationApprovalWorklist />;
}

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <CancellationsIndex /> },
  { path: "refunds", element: <RefundWorklist /> },
  { path: "refunds/:caseId", element: <RefundProcessing /> },
  { path: "inventory-release", element: <InventoryReleaseQueue /> },
  { path: "*", element: <Placeholder /> },
];
