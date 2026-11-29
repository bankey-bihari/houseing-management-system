import { Link } from "react-router-dom";
import { Bell, LogOut } from "lucide-react";
import { ProfileBadge } from "@/auth/ProfileBadge";
import { Button } from "@/shared/components/ui/button";

export function TopBar() {
  return (
    <header className="flex h-14 items-center justify-end border-b border-border bg-background px-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell className="size-4" />
        </Button>
        <ProfileBadge />
        <Button asChild variant="ghost" size="icon" aria-label="Sign out">
          <Link to="/staff/login">
            <LogOut className="size-4" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
