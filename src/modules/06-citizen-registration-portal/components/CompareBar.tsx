import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";

const MIN_COMPARE = 2;

/**
 * Floating selection bar for F06-003 Compare Units — appears once a citizen
 * checks at least one unit on InventoryBrowse/PortalExplore, and only lets
 * them proceed to /portal/inventory/compare once the minimum of 2 is met.
 */
export function CompareBar({
  selectedCount,
  maxCount,
  onClear,
  compareHref,
}: {
  selectedCount: number;
  maxCount: number;
  onClear: () => void;
  compareHref: string;
}) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background shadow-lg">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3 lg:px-8">
        <p className="text-sm font-medium">
          {selectedCount} of {maxCount} unit{selectedCount === 1 ? "" : "s"} selected for comparison
          {selectedCount < MIN_COMPARE ? " — select at least 2" : ""}
        </p>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear
          </Button>
          {selectedCount >= MIN_COMPARE ? (
            <Button asChild size="sm">
              <Link to={compareHref}>Compare</Link>
            </Button>
          ) : (
            <Button size="sm" disabled>
              Compare
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
