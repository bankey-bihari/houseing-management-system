import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { NocRequestForm } from "./screens/NocRequestForm";
import { NocCaseRegister } from "./screens/NocCaseRegister";
import { NocScrutinyWorklist } from "./screens/NocScrutinyWorklist";
import { NocScrutinyDetail } from "./screens/NocScrutinyDetail";
import { NocLetterIssuance } from "./screens/NocLetterIssuance";
import { NocReissueWithdraw } from "./screens/NocReissueWithdraw";
import { NocCaseHistory } from "./screens/NocCaseHistory";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <NocRequestForm /> },
  { path: "cases", element: <NocCaseRegister /> },
  { path: "cases/:caseId/issue", element: <NocLetterIssuance /> },
  { path: "cases/:caseId/reissue", element: <NocReissueWithdraw /> },
  { path: "cases/:caseId/history", element: <NocCaseHistory /> },
  { path: "scrutiny", element: <NocScrutinyWorklist /> },
  { path: "scrutiny/:caseId", element: <NocScrutinyDetail /> },
  { path: "*", element: <Placeholder /> },
];
