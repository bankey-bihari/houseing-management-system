import { Outlet, Link } from "react-router-dom";
import { Home } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

/**
 * Public, unauthenticated shell — docs/03-FRONTEND-ARCHITECTURE.md §3. Hosts
 * the citizen landing page and public inventory browse (F06-003's "Visitor"
 * actor), distinct from both the Citizen Portal shell (post-login) and the
 * Officer Console shell.
 */
export function PublicLayout() {
  return (
    <div className="flex min-h-svh flex-col" data-shell="public">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-8 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground">
              <Home className="size-4" />
            </span>
            BDA Housing
          </Link>
          <nav className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/explore">Explore Homes</Link>
            </Button>
            <Button asChild>
              <Link to="/citizen/login">Citizen Login</Link>
            </Button>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© Bengaluru Development Authority — Housing Management System (prototype).</p>
          <div className="flex items-center gap-4">
            <Link to="/showcase" className="hover:text-foreground hover:underline">
              Preview All User Roles →
            </Link>
            <Link to="/staff/login" className="hover:text-foreground hover:underline">
              BDA Staff Login →
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
