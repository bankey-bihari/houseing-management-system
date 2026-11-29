import { Badge } from "@/shared/components/ui/badge";
import type { PermissionLevel } from "@/auth/permissions.config";

/** A module's cell is always non-"—" by the time it reaches a nav item — see useNavTree(). */
type GrantedLevel = Exclude<PermissionLevel, "—">;

const LABEL: Record<GrantedLevel, string> = {
  F: "Full",
  C: "Create",
  A: "Approve",
  V: "View",
};

const VARIANT: Record<GrantedLevel, "full" | "create" | "approve" | "view"> = {
  F: "full",
  C: "create",
  A: "approve",
  V: "view",
};

/** Renders the F/C/A/V permission legend from docs/01-ROLES-AND-POSTS-MATRIX.md §3. */
export function PermissionBadge({ level }: { level: GrantedLevel }) {
  return (
    <Badge variant={VARIANT[level]} title={LABEL[level]}>
      {level}
    </Badge>
  );
}
