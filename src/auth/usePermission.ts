import { useIdentity } from "./IdentityProvider";
import { getBadge, type ModuleId, type PermissionLevel } from "./permissions.config";

/** Returns the F/C/A/V/— badge for the active identity + module — doc 03 §4. */
export function usePermission(moduleId: ModuleId): PermissionLevel {
  const { identity } = useIdentity();
  return getBadge(moduleId, identity.kind);
}

export function useCanAct(moduleId: ModuleId, levels: PermissionLevel[] = ["F", "C"]) {
  const badge = usePermission(moduleId);
  return levels.includes(badge);
}
