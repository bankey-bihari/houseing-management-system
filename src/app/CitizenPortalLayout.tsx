import { NavLink, Outlet, Link } from "react-router-dom";
import {
  Bell,
  ClipboardList,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingBag,
  User,
} from "lucide-react";
import { useIdentity } from "@/auth/IdentityProvider";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { cn } from "@/shared/lib/utils";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts[parts.length - 1]?.[0] ?? "")).toUpperCase();
}

/**
 * Fixed citizen-facing top nav — unlike the Officer Console sidebar, this is
 * NOT generated from MODULE_ACCESS/useNavTree: a citizen's header is a
 * product surface (Home/Dashboard/My Bookings/Help), not a module list, so
 * it's hand-maintained here by design.
 */
const CITIZEN_NAV = [
  { label: "Home", to: "/portal/inventory", icon: Home },
  { label: "Dashboard", to: "/portal", icon: LayoutDashboard, end: true },
  { label: "My Bookings", to: "/portal/applications", icon: ClipboardList },
  { label: "Help", to: "/portal/help", icon: HelpCircle },
];

/**
 * Citizen Portal shell — lighter chrome, comfortable density, top nav instead
 * of the Officer Console's dark sidebar (docs/03-FRONTEND-ARCHITECTURE.md §3),
 * but the same shared --primary/--gradient-primary brand throughout.
 */
export function CitizenPortalLayout() {
  const { identity } = useIdentity();

  return (
    <div className="flex min-h-svh flex-col" data-shell="citizen">
      <header className="bg-gradient-primary text-primary-foreground print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link to="/portal" className="font-semibold">
            BDA Housing — Citizen Portal
          </Link>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-white/10" aria-label="Notifications">
              <Bell className="size-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-auto gap-2 px-2 py-1 text-primary-foreground hover:bg-white/10">
                  <Avatar size="sm">
                    <AvatarFallback className="bg-white/15 text-primary-foreground">
                      {initials(identity.personName)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-sm font-medium">{identity.personName}</span>
                    <span className="text-xs text-primary-foreground/80">{identity.label}</span>
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="flex flex-col">
                  <span>{identity.personName}</span>
                  <span className="text-xs font-normal text-muted-foreground">{identity.label}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/portal/profile">
                    <User className="size-4" />
                    Profile Details
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/portal/settings">
                    <Settings className="size-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/portal/orders">
                    <ShoppingBag className="size-4" />
                    My Orders
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild variant="destructive">
                  <Link to="/">
                    <LogOut className="size-4" />
                    Logout
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <nav className="border-b border-border bg-background print:hidden">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-6">
          {CITIZEN_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )
              }
            >
              <item.icon className="size-4" />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
