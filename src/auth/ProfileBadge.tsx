import { useIdentity } from "./IdentityProvider";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

/** Static header profile display — name + role, no identity switching (see StaffLoginPage / ShowcaseLauncher for that). */
export function ProfileBadge() {
  const { identity } = useIdentity();

  return (
    <div className="flex items-center gap-2 rounded-full border border-input bg-background py-1 pr-3 pl-1">
      <Avatar>
        <AvatarFallback className="bg-primary/10 text-primary">{initials(identity.personName)}</AvatarFallback>
      </Avatar>
      <div className="flex flex-col leading-tight">
        <span className="text-sm font-medium text-foreground">{identity.personName}</span>
        <span className="text-xs text-muted-foreground">{identity.label}</span>
      </div>
    </div>
  );
}
