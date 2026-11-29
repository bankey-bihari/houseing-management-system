import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { MastersBrowser } from "./screens/MastersBrowser";
import { NotificationTemplateEditor } from "./screens/NotificationTemplateEditor";
import { SystemParameters } from "./screens/SystemParameters";
import { ApprovalWorkflowBuilder } from "./screens/ApprovalWorkflowBuilder";
import { ApprovalWorkflowRegister } from "./screens/ApprovalWorkflowRegister";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <MastersBrowser /> },
  { path: "templates", element: <NotificationTemplateEditor /> },
  { path: "parameters", element: <SystemParameters /> },
  { path: "workflows", element: <ApprovalWorkflowRegister /> },
  { path: "workflows/new", element: <ApprovalWorkflowBuilder /> },
  { path: "*", element: <Placeholder /> },
];
