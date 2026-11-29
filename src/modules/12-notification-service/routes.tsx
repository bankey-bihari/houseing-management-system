import type { RouteObject } from "react-router-dom";
import { Placeholder } from "./screens/Placeholder";
import { DeliveryLog } from "./screens/DeliveryLog";
import { NotificationInbox } from "./screens/NotificationInbox";
import { NotificationPreferences } from "./screens/NotificationPreferences";
import { DispatchLog } from "./screens/DispatchLog";
import { EventTemplateMapping } from "./screens/EventTemplateMapping";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <DeliveryLog /> },
  { path: "inbox", element: <NotificationInbox /> },
  { path: "preferences", element: <NotificationPreferences /> },
  { path: "dispatch", element: <DispatchLog /> },
  { path: "mappings", element: <EventTemplateMapping /> },
  { path: "*", element: <Placeholder /> },
];
