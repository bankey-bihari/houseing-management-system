import { useIdentity } from "./IdentityProvider";
import { MODULE_ACCESS, MODULE_IDS, MODULE_META, type ModuleId, type PermissionLevel } from "./permissions.config";

export interface NavItem {
  moduleId: ModuleId;
  label: string;
  path: string;
  badge: Exclude<PermissionLevel, "—">;
}

/**
 * Builds the sidebar straight from MODULE_ACCESS — docs/02-INFORMATION-ARCHITECTURE.md.
 * Only modules where the active identity's cell isn't "—" appear.
 */
export function useNavTree(): NavItem[] {
  const { identity } = useIdentity();

  const items = MODULE_IDS
    .map((moduleId) => ({
      moduleId,
      label: MODULE_META[moduleId].navLabel,
      path: MODULE_META[moduleId].path,
      badge: MODULE_ACCESS[moduleId][identity.kind],
    }))
    .filter((item): item is NavItem => item.badge !== "—");

  const dashboardIndex = items.findIndex((item) => item.moduleId === "14");
  if (dashboardIndex > 0) {
    const [dashboard] = items.splice(dashboardIndex, 1);
    items.unshift(dashboard);
  }

  return items;
}

/** Which app shell the active identity renders in — doc 03 §1 "App Shells". */
export function useActiveShell(): "officer" | "citizen" {
  const { identity } = useIdentity();
  return identity.kind === "citizen" ? "citizen" : "officer";
}
