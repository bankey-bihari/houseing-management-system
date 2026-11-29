import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { IdentityKind, ModuleId } from "./permissions.config";

export interface Identity {
  kind: IdentityKind;
  label: string;
  /** Display name for the header profile badge — mock Person Master data, doc 04 §2. */
  personName: string;
  /** Only meaningful for kind: "citizen" — drives ownership scoping (F06-004). */
  citizenId?: string;
  /** Additive Approver toggle — matrix §2/§4 footnote, doc 02 §7. */
  approverFor?: { moduleId: ModuleId; level: number }[];
}

export const IDENTITIES: Identity[] = [
  { kind: "superAdmin", label: "Super Administrator", personName: "Anitha Rao" },
  { kind: "engineeringOfficer", label: "Engineering Officer", personName: "Suresh Kumar" },
  { kind: "housingEstateOfficer", label: "Housing/Estate Officer", personName: "Deepa Nair" },
  { kind: "accountsOfficer", label: "Accounts Officer", personName: "Kavitha Iyer" },
  { kind: "registrationOfficer", label: "Registration Officer", personName: "Ravi Shankar" },
  { kind: "possessionOfficer", label: "Possession Officer", personName: "Mohammed Aslam" },
  { kind: "auditor", label: "Auditor", personName: "Priya Sharma" },
  { kind: "citizen", label: "Citizen", personName: "Ramesh Kumar", citizenId: "CIT-3001" },
];

interface IdentityContextValue {
  identity: Identity;
  setIdentity: (identity: Identity) => void;
  isApproverFor: (moduleId: ModuleId) => boolean;
  toggleApprover: (moduleId: ModuleId, level?: number) => void;
}

const IdentityContext = createContext<IdentityContextValue | null>(null);

/** Persists the active identity across a page reload — a real session would carry this via a cookie/JWT. */
const STORAGE_KEY = "bda-hms-identity-kind";

function loadStoredIdentity(): Identity {
  const storedKind = window.sessionStorage.getItem(STORAGE_KEY);
  return IDENTITIES.find((i) => i.kind === storedKind) ?? IDENTITIES[0];
}

export function IdentityProvider({ children }: { children: ReactNode }) {
  const [identity, setIdentityState] = useState<Identity>(loadStoredIdentity);

  const setIdentity = (next: Identity) => {
    setIdentityState(next);
    window.sessionStorage.setItem(STORAGE_KEY, next.kind);
  };

  const value = useMemo<IdentityContextValue>(
    () => ({
      identity,
      setIdentity,
      isApproverFor: (moduleId) =>
        identity.approverFor?.some((a) => a.moduleId === moduleId) ?? false,
      toggleApprover: (moduleId, level = 1) =>
        setIdentityState((current) => {
          const has = current.approverFor?.some((a) => a.moduleId === moduleId);
          const approverFor = has
            ? current.approverFor?.filter((a) => a.moduleId !== moduleId)
            : [...(current.approverFor ?? []), { moduleId, level }];
          return { ...current, approverFor };
        }),
    }),
    [identity],
  );

  return <IdentityContext.Provider value={value}>{children}</IdentityContext.Provider>;
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error("useIdentity must be used within an IdentityProvider");
  return ctx;
}
