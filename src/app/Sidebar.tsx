import { NavLink } from "react-router-dom";
import { useNavTree } from "@/auth/useNavTree";
import { PermissionBadge } from "@/shared/components/PermissionBadge";
import { cn } from "@/shared/lib/utils";

/**
 * Officer Console sidebar — generated straight from the active identity's
 * MODULE_ACCESS column, per docs/02-INFORMATION-ARCHITECTURE.md.
 */
export function Sidebar() {
  const items = useNavTree();

  return (
    <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-sidebar-border px-4">
        <span className="bg-gradient-primary size-6 rounded-md" />
        <span className="font-semibold">BDA Housing</span>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
        {items.map((item) => (
          <NavLink
            key={item.moduleId}
            to={`/console/${item.path}`}
            className={({ isActive }) =>
              cn(
                "flex items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors",
                isActive
                  ? "border-sidebar-border bg-sidebar-accent text-sidebar-accent-foreground"
                  : "border-transparent text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
              )
            }
          >
            <span className="truncate">{item.label}</span>
            <PermissionBadge level={item.badge} />
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
