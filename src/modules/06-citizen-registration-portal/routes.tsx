import type { RouteObject } from "react-router-dom";
import { PortalLanding } from "./screens/PortalLanding";
import { PortalExplore } from "./screens/PortalExplore";
import { UnitDetail } from "./screens/UnitDetail";
import { CompareUnits } from "./screens/CompareUnits";
import { CitizenProfile } from "./screens/CitizenProfile";
import { PasswordChange } from "./screens/PasswordChange";
import { MyHousingCaseList } from "./screens/MyHousingCaseList";
import { MyHousingDetail } from "./screens/MyHousingDetail";

/**
 * Mounted at /portal — see docs/02-INFORMATION-ARCHITECTURE.md §9.
 * "inventory" uses PortalExplore (personalized: suggestions/recently viewed/
 * newly added) rather than the plain InventoryBrowse used at the public
 * /explore route — personalization needs an authenticated citizen (F06-004).
 */
export const moduleRoutes: RouteObject[] = [
  { index: true, element: <PortalLanding /> },
  { path: "inventory", element: <PortalExplore /> },
  { path: "inventory/compare", element: <CompareUnits /> },
  { path: "units/:unitId", element: <UnitDetail backHref="/portal/inventory" ctaMode="portal" /> },
  { path: "my-housing", element: <MyHousingCaseList /> },
  { path: "my-housing/:caseId", element: <MyHousingDetail /> },
  { path: "profile", element: <CitizenProfile /> },
  { path: "password", element: <PasswordChange /> },
];
