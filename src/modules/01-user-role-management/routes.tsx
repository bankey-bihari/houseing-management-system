import type { RouteObject } from "react-router-dom";
import { PersonRegister } from "./screens/PersonRegister";
import { PersonCreateEdit } from "./screens/PersonCreateEdit";
import { PersonPostMapping } from "./screens/PersonPostMapping";
import { PostRegister } from "./screens/PostRegister";
import { PostCreateEdit } from "./screens/PostCreateEdit";
import { OrgHierarchyView } from "./screens/OrgHierarchyView";
import { RoleRegister } from "./screens/RoleRegister";
import { RoleCreateEdit } from "./screens/RoleCreateEdit";
import { CitizenCredentialLinkageRegister } from "./screens/CitizenCredentialLinkageRegister";
import { AccessAuditRegister } from "./screens/AccessAuditRegister";
import { SoDConflictRules } from "./screens/SoDConflictRules";
import { SoDViolationRegister } from "./screens/SoDViolationRegister";

/** Mounted at /console/user-role-management — see docs/02-INFORMATION-ARCHITECTURE.md §1. */
export const moduleRoutes: RouteObject[] = [
  { index: true, element: <PersonRegister /> },
  { path: "persons/new", element: <PersonCreateEdit /> },
  { path: "persons/:personId/edit", element: <PersonCreateEdit /> },
  { path: "persons/:personId/posts", element: <PersonPostMapping /> },
  { path: "posts", element: <PostRegister /> },
  { path: "posts/new", element: <PostCreateEdit /> },
  { path: "posts/:postId/edit", element: <PostCreateEdit /> },
  { path: "posts/hierarchy", element: <OrgHierarchyView /> },
  { path: "roles", element: <RoleRegister /> },
  { path: "roles/new", element: <RoleCreateEdit /> },
  { path: "roles/:roleId/edit", element: <RoleCreateEdit /> },
  { path: "citizen-credential-linkage", element: <CitizenCredentialLinkageRegister /> },
  { path: "audit", element: <AccessAuditRegister /> },
  { path: "sod-conflict-rules", element: <SoDConflictRules /> },
  { path: "sod-violations", element: <SoDViolationRegister /> },
];
