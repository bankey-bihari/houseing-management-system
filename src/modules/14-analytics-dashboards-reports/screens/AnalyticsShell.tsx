import { useEffect } from "react";
import { Navigate } from "react-router-dom";
import { BarChart3 } from "lucide-react";
import { useIdentity, type Identity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import type { IdentityKind } from "@/auth/permissions.config";
import { EmptyState } from "@/shared/components/EmptyState";
import { PageContainer } from "@/shared/components/PageContainer";

/**
 * Analytics Shell / Landing (F14-001) — the module's router, per
 * modules/14 component-map.md: it alone decides which view an identity
 * lands in; the dashboards themselves never self-select. It also owns the
 * saved filter context every Module 14 view reads (mock-data.md
 * DashboardFilter), so drill-through and re-entry keep the user's
 * project/date scope.
 */

/**
 * The four dashboards (docs/01-ROLES-AND-POSTS-MATRIX.md §5) plus the
 * F14-006 operational reports view — the landing target for the three
 * register-scoped officer posts, which own no dashboard of their own
 * (modules/14 roles-in-module.md). View names double as the sub-route
 * segments under this module's mount (component-map.md route column).
 */
export type AnalyticsView = "management" | "engineering" | "accounts" | "citizen" | "reports";

/**
 * Query shape shared by every Module 14 view — modules/14 mock-data.md
 * (F14-001), extended with the area/zone filter F14-002's Inputs add
 * ("date/project/area filters"); zone matches Project.location.zone.
 */
export interface DashboardFilter {
  view: AnalyticsView;
  projectId?: string;
  zone?: string;
  dateRange?: { from: string; to: string };
}

/**
 * One authorized view per identity — docs/01 §5 Dashboard Ownership +
 * roles-in-module.md. Auditor may open every view read-only, so lands on
 * the widest one (management) rather than a chooser.
 */
export const AUTHORIZED_VIEW: Record<IdentityKind, AnalyticsView> = {
  superAdmin: "management",
  approver: "management",
  auditor: "management",
  engineeringOfficer: "engineering",
  accountsOfficer: "accounts",
  housingEstateOfficer: "reports",
  registrationOfficer: "reports",
  possessionOfficer: "reports",
  citizen: "citizen",
};

const STORAGE_PREFIX = "bda-hms:analytics-filter:";

/** Citizen contexts are keyed per citizenId — ownership isolation (F14-001 Validations). */
function storageKey(identity: Identity): string {
  return STORAGE_PREFIX + identity.kind + (identity.citizenId ? `:${identity.citizenId}` : "");
}

/**
 * Restore the saved filter context, re-validated on every entry: the view is
 * always re-derived from the matrix (a stale saved view can never route into
 * an unauthorized dashboard) and an inverted date range is dropped rather
 * than passed to a gateway (F14-001 Validations).
 */
export function loadFilterContext(identity: Identity): DashboardFilter {
  const view = AUTHORIZED_VIEW[identity.kind];
  try {
    const raw = localStorage.getItem(storageKey(identity));
    if (!raw) return { view };
    const saved = JSON.parse(raw) as Partial<DashboardFilter>;
    const dateRange =
      saved.dateRange && saved.dateRange.from <= saved.dateRange.to ? saved.dateRange : undefined;
    return { view, projectId: saved.projectId, zone: saved.zone, dateRange };
  } catch {
    return { view };
  }
}

export function saveFilterContext(identity: Identity, filter: DashboardFilter): void {
  try {
    localStorage.setItem(storageKey(identity), JSON.stringify(filter));
  } catch {
    // localStorage unavailable (private browsing, etc.) — saved context is a convenience, fail silently.
  }
}

export function AnalyticsShell() {
  const { identity } = useIdentity();
  const badge = usePermission("14");
  const view = badge === "—" ? undefined : AUTHORIZED_VIEW[identity.kind];

  // Persist the re-validated context before handing off, so the target view
  // opens with the same project/date scope the identity last used.
  useEffect(() => {
    if (view) saveFilterContext(identity, loadFilterContext(identity));
  }, [identity, view]);

  // Unavailable-view handling (F14-001 Outputs). Matrix row 14 currently has
  // no "—" cell, but guarding is content-level by convention (doc 03 §4).
  if (!view) {
    return (
      <PageContainer>
        <EmptyState
          icon={BarChart3}
          title="No analytics view available"
          description="Your current role has no authorized dashboard or report view. Role-to-view mapping is maintained in Module 01."
        />
      </PageContainer>
    );
  }

  return <Navigate to={view} replace />;
}
