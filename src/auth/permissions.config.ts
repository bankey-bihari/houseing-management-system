/**
 * MODULE_ACCESS — the Module × Post permission matrix, transcribed verbatim
 * from docs/01-ROLES-AND-POSTS-MATRIX.md §4. This is the single source both
 * useNavTree() (doc 02) and route guards read from — if the matrix changes,
 * this file changes, and both shells update automatically.
 */
export type PermissionLevel = "F" | "C" | "A" | "V" | "—";

export type ModuleId =
  | "01" | "02" | "03" | "04" | "05" | "06" | "07"
  | "08" | "09" | "10" | "11" | "12" | "13" | "14" | "15";

/** The 9 selectable identities — matrix §2. */
export type IdentityKind =
  | "superAdmin"
  | "engineeringOfficer"
  | "housingEstateOfficer"
  | "accountsOfficer"
  | "registrationOfficer"
  | "possessionOfficer"
  | "approver"
  | "auditor"
  | "citizen";

/**
 * Explicit 01→15 iteration order. `Object.keys(MODULE_META)` looks
 * equivalent but isn't safe to sort/iterate on: JS enumerates integer-like
 * string keys ("10"–"15") in ascending numeric order *before* any
 * non-integer-like key ("01"–"09", which have a leading zero and so aren't
 * canonical array indices), regardless of insertion order. Anything that
 * needs module order (sidebar nav, showcase landing pick) must use this.
 */
export const MODULE_IDS: ModuleId[] = [
  "01", "02", "03", "04", "05", "06", "07",
  "08", "09", "10", "11", "12", "13", "14", "15",
];

export const MODULE_META: Record<ModuleId, { name: string; navLabel: string; path: string }> = {
  "01": { name: "User & Role Management", navLabel: "User Roles", path: "user-role-management" },
  "02": { name: "Master Data & System Configuration", navLabel: "Master Data", path: "master-data" },
  "03": { name: "Housing Project Management", navLabel: "Projects", path: "projects" },
  "04": { name: "Flats/Villas Inventory & Status", navLabel: "Inventory", path: "units" },
  "05": { name: "Housing Notification Management", navLabel: "Housing Alerts", path: "notifications" },
  "06": { name: "Citizen Registration Portal", navLabel: "Portal", path: "portal" },
  "07": { name: "Application & First-Come Booking", navLabel: "Applications", path: "applications" },
  "08": { name: "Online Payment Management", navLabel: "Payments", path: "payments" },
  "09": { name: "Allotment, Sale Deed, Registration & Possession", navLabel: "Allotment", path: "allotment" },
  "10": { name: "Cancellation, Refund & Auto-Cancellation", navLabel: "Cancellations", path: "cancellations" },
  "11": { name: "Bank Loan / NOC Management", navLabel: "Loan NOC", path: "noc" },
  "12": { name: "Notification Service", navLabel: "Notification Service", path: "notification-service" },
  "13": { name: "API Integration Hub", navLabel: "API Hub", path: "integrations" },
  "14": { name: "Analytics Dashboards & Reports", navLabel: "Dashboard", path: "analytics" },
  "15": { name: "Data Migration", navLabel: "Data Migration", path: "data-migration" },
};

export const MODULE_ACCESS: Record<ModuleId, Record<IdentityKind, PermissionLevel>> = {
  "01": { superAdmin: "F", engineeringOfficer: "—", housingEstateOfficer: "—", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "—", auditor: "V", citizen: "—" },
  "02": { superAdmin: "F", engineeringOfficer: "C", housingEstateOfficer: "V", accountsOfficer: "V", registrationOfficer: "V", possessionOfficer: "V", approver: "—", auditor: "V", citizen: "—" },
  "03": { superAdmin: "F", engineeringOfficer: "F", housingEstateOfficer: "V", accountsOfficer: "V", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "V" },
  "04": { superAdmin: "F", engineeringOfficer: "F", housingEstateOfficer: "V", accountsOfficer: "V", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "V" },
  "05": { superAdmin: "F", engineeringOfficer: "V", housingEstateOfficer: "F", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "V" },
  "06": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "C", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "—", auditor: "V", citizen: "F" },
  "07": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "F", accountsOfficer: "V", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "C" },
  "08": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "V", accountsOfficer: "F", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "C" },
  "09": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "F", accountsOfficer: "V", registrationOfficer: "F", possessionOfficer: "F", approver: "A", auditor: "V", citizen: "V" },
  "10": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "C", accountsOfficer: "C", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "C" },
  "11": { superAdmin: "V", engineeringOfficer: "—", housingEstateOfficer: "F", accountsOfficer: "V", registrationOfficer: "—", possessionOfficer: "—", approver: "A", auditor: "V", citizen: "C" },
  "12": { superAdmin: "F", engineeringOfficer: "—", housingEstateOfficer: "—", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "—", auditor: "V", citizen: "V" },
  "13": { superAdmin: "F", engineeringOfficer: "—", housingEstateOfficer: "—", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "—", auditor: "V", citizen: "—" },
  "14": { superAdmin: "F", engineeringOfficer: "V", housingEstateOfficer: "V", accountsOfficer: "V", registrationOfficer: "V", possessionOfficer: "V", approver: "V", auditor: "V", citizen: "V" },
  "15": { superAdmin: "F", engineeringOfficer: "V", housingEstateOfficer: "—", accountsOfficer: "—", registrationOfficer: "—", possessionOfficer: "—", approver: "—", auditor: "V", citizen: "—" },
};

export function getBadge(moduleId: ModuleId, identity: IdentityKind): PermissionLevel {
  return MODULE_ACCESS[moduleId][identity];
}

const BADGE_RANK: Record<PermissionLevel, number> = { F: 3, C: 2, A: 1, V: 0, "—": -1 };

/**
 * The lowest-numbered module where this identity holds its strongest
 * permission level — used to pick a sensible "landing" screen (e.g. the
 * showcase launcher) without hand-maintaining a second per-identity list.
 * Returns undefined only for an identity with no access to any module.
 */
export function getPrimaryModuleId(identity: IdentityKind): ModuleId | undefined {
  let best: ModuleId | undefined;
  let bestRank = -1;
  for (const id of MODULE_IDS) {
    const rank = BADGE_RANK[MODULE_ACCESS[id][identity]];
    if (rank > bestRank) {
      bestRank = rank;
      best = id;
    }
  }
  return best;
}
