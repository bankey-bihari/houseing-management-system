import type { RouteObject } from "react-router-dom";
import { AadhaarEkycConnector } from "./screens/AadhaarEkycConnector";
import { ConnectorHub } from "./screens/ConnectorHub";
import { DigiLockerConnector } from "./screens/DigiLockerConnector";
import { ReconciliationExceptions } from "./screens/ReconciliationExceptions";
import { Placeholder } from "./screens/Placeholder";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <ConnectorHub /> },
  { path: "reconciliation", element: <ReconciliationExceptions /> },
  { path: "digilocker", element: <DigiLockerConnector /> },
  { path: "aadhaar-ekyc", element: <AadhaarEkycConnector /> },
  { path: "*", element: <Placeholder /> },
];
