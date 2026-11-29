import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { AuditReadOnlyBanner } from "@/shared/components/AuditReadOnlyBanner";

/** BDA Officer Console shell — docs/03-FRONTEND-ARCHITECTURE.md §1/§3. */
export function OfficerConsoleLayout() {
  return (
    <div className="flex min-h-svh" data-shell="officer">
      <div className="shrink-0 print:hidden">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="print:hidden">
          <TopBar />
          <AuditReadOnlyBanner />
        </div>
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
