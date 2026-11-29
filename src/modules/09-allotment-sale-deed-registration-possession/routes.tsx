import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { AllotmentWorklist } from "./screens/AllotmentWorklist";
import { AllotmentLetterIssue } from "./screens/AllotmentLetterIssue";
import { SaleDeedWorklist } from "./screens/SaleDeedWorklist";
import { DraftSaleDeedEditor } from "./screens/DraftSaleDeedEditor";
import { RegistrationWorklist } from "./screens/RegistrationWorklist";
import { OfflineRegistrationEntry } from "./screens/OfflineRegistrationEntry";
import { PossessionWorklist } from "./screens/PossessionWorklist";
import { PossessionHandover } from "./screens/PossessionHandover";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <AllotmentWorklist /> },
  { path: "sale-deed", element: <SaleDeedWorklist /> },
  { path: "sale-deed/:caseId/edit", element: <DraftSaleDeedEditor /> },
  { path: "registration", element: <RegistrationWorklist /> },
  { path: "registration/:caseId", element: <OfflineRegistrationEntry /> },
  { path: "possession", element: <PossessionWorklist /> },
  { path: "possession/:caseId", element: <PossessionHandover /> },
  { path: ":bookingId", element: <AllotmentLetterIssue /> },
  { path: "*", element: <Placeholder /> },
];
