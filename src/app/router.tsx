import { createBrowserRouter, Navigate, type RouteObject } from "react-router-dom";
import { CitizenLoginPage } from "@/auth/CitizenLoginPage";
import { RegistrationWizard } from "@/modules/06-citizen-registration-portal/screens/RegistrationWizard";
import { StaffLoginPage } from "@/auth/StaffLoginPage";
import { PasswordChangePage } from "@/auth/PasswordChangePage";
import { ShowcaseLauncher } from "@/auth/ShowcaseLauncher";
import { OfficerConsoleLayout } from "./OfficerConsoleLayout";
import { CitizenPortalLayout } from "./CitizenPortalLayout";
import { PublicLayout } from "./PublicLayout";
import { ComingSoon } from "@/shared/components/ComingSoon";
import { MODULE_ACCESS, MODULE_IDS, MODULE_META, type ModuleId } from "@/auth/permissions.config";
import { LandingPage } from "@/modules/06-citizen-registration-portal/screens/LandingPage";
import { LandingPageV2 } from "@/modules/06-citizen-registration-portal/screens/LandingPageV2";
import { LandingPageV3 } from "@/modules/06-citizen-registration-portal/screens/LandingPageV3";
import { InventoryBrowse } from "@/modules/06-citizen-registration-portal/screens/InventoryBrowse";
import { UnitDetail } from "@/modules/06-citizen-registration-portal/screens/UnitDetail";
import { CitizenNotificationDetail } from "@/modules/05-housing-notification-management/screens/CitizenNotificationDetail";
import { NotificationInbox } from "@/modules/12-notification-service/screens/NotificationInbox";
import { NotificationPreferences } from "@/modules/12-notification-service/screens/NotificationPreferences";

import { moduleRoutes as m01 } from "@/modules/01-user-role-management/routes";
import { moduleRoutes as m02 } from "@/modules/02-master-data-system-configuration/routes";
import { moduleRoutes as m03 } from "@/modules/03-housing-project-management/routes";
import { moduleRoutes as m04 } from "@/modules/04-flats-villas-inventory-status/routes";
import { moduleRoutes as m05 } from "@/modules/05-housing-notification-management/routes";
import { moduleRoutes as m06 } from "@/modules/06-citizen-registration-portal/routes";
import { moduleRoutes as m07 } from "@/modules/07-application-first-come-booking/routes";
import { moduleRoutes as m08 } from "@/modules/08-online-payment-management/routes";
import { moduleRoutes as m09 } from "@/modules/09-allotment-sale-deed-registration-possession/routes";
import { moduleRoutes as m10 } from "@/modules/10-cancellation-refund-auto-cancellation/routes";
import { moduleRoutes as m11 } from "@/modules/11-bank-loan-noc-management/routes";
import { moduleRoutes as m12 } from "@/modules/12-notification-service/routes";
import { moduleRoutes as m13 } from "@/modules/13-api-integration-hub/routes";
import { moduleRoutes as m14 } from "@/modules/14-analytics-dashboards-reports/routes";
import { moduleRoutes as m15 } from "@/modules/15-data-migration/routes";

const OFFICER_MODULES: Record<ModuleId, RouteObject[]> = {
  "01": m01, "02": m02, "03": m03, "04": m04, "05": m05, "06": m06, "07": m07,
  "08": m08, "09": m09, "10": m10, "11": m11, "12": m12, "13": m13, "14": m14, "15": m15,
};

// Every module mounts under /console/<path> — nav (doc 02) and routing (doc 03 §4-5)
// both key off the same MODULE_META/MODULE_ACCESS config, so nothing here can drift
// from the sidebar the identity actually sees.
const officerChildren = MODULE_IDS.map((id) => ({
  path: MODULE_META[id].path,
  children: OFFICER_MODULES[id],
}));

// Citizen Portal: Module 06 owns real routes; every other citizen-visible
// module (matrix §4 non-"—" citizen cells) gets a citizen-flavored fallback
// so the top nav never 404s ahead of that module's Phase 1 build.
const CITIZEN_BUILT: ModuleId[] = ["06", "07", "08", "10", "11", "14"];
const citizenFallbackChildren = MODULE_IDS
  .filter((id) => MODULE_ACCESS[id].citizen !== "—" && !CITIZEN_BUILT.includes(id))
  .map((id) => ({
    path: MODULE_META[id].path,
    element: <ComingSoon moduleName={MODULE_META[id].name} phase="Phase 1 (Citizen-Facing)" />,
  }));

// Header-nav / profile-dropdown destinations that aren't backed by a module
// (docs/01 has no "Help" or profile-management module) — same ComingSoon
// placeholder mechanism as the module fallbacks above.
const citizenStaticChildren: RouteObject[] = [
  { path: "help", element: <ComingSoon moduleName="Help & Support" phase="Phase 1 (Citizen-Facing)" /> },
  { path: "settings", element: <ComingSoon moduleName="Settings" phase="Phase 1 (Citizen-Facing)" /> },
  { path: "orders", element: <ComingSoon moduleName="My Orders" phase="Phase 1 (Citizen-Facing)" /> },
];

export const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: "explore", element: <InventoryBrowse /> },
      { path: "explore/units/:unitId", element: <UnitDetail backHref="/explore" ctaMode="public" /> },
    ],
  },
  { path: "/v2", element: <LandingPageV2 /> },
  { path: "/v3", element: <LandingPageV3 /> },
  { path: "/citizen/login", element: <CitizenLoginPage /> },
  { path: "/citizen/register", element: <RegistrationWizard /> },
  { path: "/staff/login", element: <StaffLoginPage /> },
  { path: "/staff/password-change", element: <PasswordChangePage /> },
  { path: "/showcase", element: <ShowcaseLauncher /> },
  {
    path: "/console",
    element: <OfficerConsoleLayout />,
    children: officerChildren,
  },
  {
    path: "/portal",
    element: <CitizenPortalLayout />,
    children: [
      ...m06,
      { path: MODULE_META["07"].path, children: m07 },
      { path: MODULE_META["08"].path, children: m08 },
      { path: MODULE_META["10"].path, children: m10 },
      { path: MODULE_META["11"].path, children: m11 },
      // "My Status" (Module 14 citizen dashboard) merged into the /portal index — redirect any stray link/bookmark.
      { path: MODULE_META["14"].path, element: <Navigate to="/portal" replace /> },
      { path: "notifications/:notificationId", element: <CitizenNotificationDetail /> },
      { path: "notifications-inbox", element: <NotificationInbox /> },
      { path: "notification-preferences", element: <NotificationPreferences /> },
      ...citizenFallbackChildren,
      ...citizenStaticChildren,
    ],
  },
]);
