import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterDef {
  id: string;
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
  /** The option value that counts as "no filter applied" — defaults to "all". */
  clearValue?: string;
}

/**
 * Row of Select-based filters for list screens (e.g. InventoryBrowse's
 * project filter), plus a "Clear filters" action once anything is active.
 * Each filter stays a plain, independent Select — this component only
 * standardizes their layout and the shared clear-all affordance.
 */
export function FilterBar({
  filters,
  onClearAll,
  className,
}: {
  filters: FilterDef[];
  onClearAll?: () => void;
  className?: string;
}) {
  const activeCount = filters.filter((f) => f.value !== (f.clearValue ?? "all")).length;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {filters.map((f) => (
        <Select key={f.id} value={f.value} onValueChange={f.onChange}>
          <SelectTrigger className="w-[180px]" aria-label={f.label}>
            <SelectValue placeholder={f.label} />
          </SelectTrigger>
          <SelectContent>
            {f.options.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ))}
      {activeCount > 0 && onClearAll ? (
        <Button type="button" variant="ghost" size="sm" onClick={onClearAll}>
          Clear filters ({activeCount})
        </Button>
      ) : null}
    </div>
  );
}
