import { Navigate, type RouteObject } from "react-router-dom";
import { AnalyticsShell } from "./screens/AnalyticsShell";
import { ManagementDashboard } from "./screens/ManagementDashboard";
import { EngineeringDashboard } from "./screens/EngineeringDashboard";
import { AccountsDashboard } from "./screens/AccountsDashboard";
import { StandardReports } from "./screens/StandardReports";
import { FinancialReports } from "./screens/FinancialReports";
import { ExportStatusHistory } from "./screens/ExportStatusHistory";
import { Placeholder } from "./screens/Placeholder";

/**
 * Mounted at /console/analytics (officer identities) and /portal/analytics
 * (citizen) — see modules/14 component-map.md. The shell redirects the
 * index to the identity's one authorized view.
 */
export const moduleRoutes: RouteObject[] = [
  { index: true, element: <AnalyticsShell /> },
  { path: "management", element: <ManagementDashboard /> },
  { path: "engineering", element: <EngineeringDashboard /> },
  { path: "accounts", element: <AccountsDashboard /> },
  // Citizen Dashboard was merged into the Citizen Portal's own /portal index (PortalLanding) — redirect stray entry here.
  { path: "citizen", element: <Navigate to="/portal" replace /> },
  { path: "reports", element: <StandardReports /> },
  { path: "reports/financial", element: <FinancialReports /> },
  { path: "exports", element: <ExportStatusHistory /> },
  { path: "*", element: <Placeholder /> },
];
