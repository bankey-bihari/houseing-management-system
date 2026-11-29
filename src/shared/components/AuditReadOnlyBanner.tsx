import { ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";
import { useIdentity } from "@/auth/IdentityProvider";

/** Matrix §6: "a single global read-only flag that hides all action buttons." */
export function AuditReadOnlyBanner() {
  const { identity } = useIdentity();
  if (identity.kind !== "auditor") return null;

  return (
    <Alert className="rounded-none border-x-0 border-t-0">
      <ShieldAlert className="size-4" />
      <AlertTitle>Read-only — Auditor</AlertTitle>
      <AlertDescription>
        You&apos;re viewing every module as Auditor. All create/edit/approve actions are hidden.
      </AlertDescription>
    </Alert>
  );
}
