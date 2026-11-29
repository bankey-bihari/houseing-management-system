import type { Identity } from "@/auth/IdentityProvider";
import { getBadge, type ModuleId, type PermissionLevel } from "@/auth/permissions.config";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Enforces the same rule a real backend must — docs/04-MOCK-DATA-STRATEGY.md §3.3. */
export function assertAccess(moduleId: ModuleId, identity: Identity, allow: PermissionLevel[] = ["F", "C", "A", "V"]) {
  const badge = getBadge(moduleId, identity.kind);
  if (badge === "—" || !allow.includes(badge)) {
    throw new ApiError(`Forbidden: ${identity.kind} has no access to module ${moduleId}`, 403);
  }
  return badge;
}

/** Ownership filter for the Citizen Portal (F06-004). */
export function scopeToOwner<T extends { citizenId?: string }>(rows: T[], identity: Identity): T[] {
  return identity.kind === "citizen" ? rows.filter((r) => r.citizenId === identity.citizenId) : rows;
}
