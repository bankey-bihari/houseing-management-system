import type { RouteObject } from "react-router-dom";
import { UnitRegister } from "./screens/UnitRegister";
import { UnitCreateEdit } from "./screens/UnitCreateEdit";
import { UnitDetailOfficer } from "./screens/UnitDetailOfficer";
import { UnitPricingCharges } from "./screens/UnitPricingCharges";
import { UnitStatusDashboard } from "./screens/UnitStatusDashboard";
import { UnitStatusTimeline } from "./screens/UnitStatusTimeline";
import { UnitDocumentsMedia } from "./screens/UnitDocumentsMedia";
import { UnitChangeRequest } from "./screens/UnitChangeRequest";
import { UnitChangeApproval } from "./screens/UnitChangeApproval";
import { Placeholder } from "./screens/Placeholder";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <UnitRegister /> },
  { path: "new", element: <UnitCreateEdit /> },
  { path: "status", element: <UnitStatusDashboard /> },
  { path: "change-requests", element: <UnitChangeApproval /> },
  { path: ":unitId", element: <UnitDetailOfficer /> },
  { path: ":unitId/edit", element: <UnitCreateEdit /> },
  { path: ":unitId/pricing", element: <UnitPricingCharges /> },
  { path: ":unitId/documents", element: <UnitDocumentsMedia /> },
  { path: ":unitId/status-history", element: <UnitStatusTimeline /> },
  { path: ":unitId/change-request", element: <UnitChangeRequest /> },
  { path: "*", element: <Placeholder /> },
];
