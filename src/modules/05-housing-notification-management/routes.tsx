import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { NotificationRegister } from "./screens/NotificationRegister";
import { NotificationCreateEdit } from "./screens/NotificationCreateEdit";
import { NotificationExtendModifyWithdraw } from "./screens/NotificationExtendModifyWithdraw";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <NotificationRegister /> },
  { path: "new", element: <NotificationCreateEdit /> },
  { path: ":notificationId/edit", element: <NotificationCreateEdit /> },
  { path: ":notificationId/extend", element: <NotificationExtendModifyWithdraw /> },
  { path: "*", element: <Placeholder /> },
];
