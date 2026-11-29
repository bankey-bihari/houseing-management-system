import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { ProjectRegister } from "./screens/ProjectRegister";
import { ProjectCreateEdit } from "./screens/ProjectCreateEdit";
import { ProjectDetail } from "./screens/ProjectDetail";
import { ProjectDocumentsMedia } from "./screens/ProjectDocumentsMedia";
import { ProjectApprovalWorklist } from "./screens/ProjectApprovalWorklist";
import { ProjectPublishControl } from "./screens/ProjectPublishControl";
import { ProjectHistoryTimeline } from "./screens/ProjectHistoryTimeline";
import { ProjectAdvancedSearch } from "./screens/ProjectAdvancedSearch";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <ProjectRegister /> },
  { path: "new", element: <ProjectCreateEdit /> },
  { path: "approvals", element: <ProjectApprovalWorklist /> },
  { path: "search", element: <ProjectAdvancedSearch /> },
  { path: ":projectId", element: <ProjectDetail /> },
  { path: ":projectId/edit", element: <ProjectCreateEdit /> },
  { path: ":projectId/documents", element: <ProjectDocumentsMedia /> },
  { path: ":projectId/publish", element: <ProjectPublishControl /> },
  { path: ":projectId/history", element: <ProjectHistoryTimeline /> },
  { path: "*", element: <Placeholder /> },
];
