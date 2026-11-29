import { Link } from "react-router-dom";
import { Building2 } from "lucide-react";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import type { Project, Unit } from "@/domain/types";

/**
 * Compact recap of the unit picked in Step 1 (Module 06's inventory browse
 * / unit detail — the wizard doesn't re-render a full picker). Keeps that
 * context visible on every later step without spending the vertical space
 * a full property card would.
 */
export function SelectedUnitBanner({
  unit,
  project,
  changeHref,
}: {
  unit: Unit;
  project?: Project;
  changeHref: string;
}) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 py-1">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Building2 aria-hidden className="size-5" />
          </div>
          <div>
            <p className="text-sm font-medium">
              {project?.name ?? "—"} · Unit {unit.unitNo}
            </p>
            <p className="text-xs text-muted-foreground">
              {unit.propertyType} · {unit.areas.carpet} sq.ft{unit.facing ? ` · ${unit.facing} facing` : ""}
            </p>
          </div>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={changeHref}>Change Unit</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
