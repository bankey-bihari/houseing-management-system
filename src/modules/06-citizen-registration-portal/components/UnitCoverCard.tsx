import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { totalCost } from "@/domain/calculations";
import { formatRupeesCompact } from "@/shared/lib/format";
import { getProjectCoverImage } from "@/shared/assets/covers";
import type { Project, Unit } from "@/domain/types";

export type UnitCoverCardTag = "Suggested" | "Viewed" | "New" | "Featured";

/**
 * Shared unit card — image (original cover illustration, no photo library
 * exists) with an overlay badge + "View details" scrim, then key stats
 * below. Used by every unit-card grid across Module 06 (public /explore,
 * PortalExplore's rails, and LandingPage's featured teaser) so the citizen
 * sees one consistent card design everywhere, not three near-identical ones.
 *
 * `onCompareToggle` is opt-in (F06-003 Compare Units) — pass it only from
 * the primary browse grids, not the personalized rails, so a citizen builds
 * a comparison set from the full list rather than scattered recommendations.
 */
export function UnitCoverCard({
  unit,
  project,
  detailHref,
  tag,
  compareSelected = false,
  compareDisabled = false,
  onCompareToggle,
}: {
  unit: Unit;
  project?: Project;
  detailHref: string;
  tag?: UnitCoverCardTag;
  compareSelected?: boolean;
  compareDisabled?: boolean;
  onCompareToggle?: (unitId: string) => void;
}) {
  const tagVariant = tag === "New" ? "default" : tag === "Suggested" || tag === "Featured" ? "secondary" : "outline";
  const coverImage = getProjectCoverImage(unit.id, unit.propertyType);
  // "outline" has no fill of its own — over a photo it needs an opaque backing to stay readable.
  const opaquePill = "border-none bg-background text-foreground shadow-sm";

  return (
    <Card className="group gap-0 overflow-hidden p-0 transition-shadow hover:shadow-lg">
      <Link to={detailHref} className="relative block aspect-[16/10] overflow-hidden bg-muted">
        <img
          src={coverImage}
          alt={`${project?.name ?? unit.propertyType} — exterior illustration`}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <div className="flex items-center gap-2">
            {onCompareToggle ? (
              <span
                className="flex items-center rounded-md bg-background/90 p-1 shadow-sm"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <Checkbox
                  checked={compareSelected}
                  disabled={compareDisabled}
                  onCheckedChange={() => onCompareToggle(unit.id)}
                  aria-label={
                    compareSelected
                      ? `Remove ${unit.unitNo} from comparison`
                      : `Select ${unit.unitNo} for comparison`
                  }
                />
              </span>
            ) : null}
            {tag ? (
              <Badge variant={tagVariant} className={tagVariant === "outline" ? opaquePill : "shadow-sm"}>
                {tag}
              </Badge>
            ) : null}
          </div>
          <Badge
            variant={unit.status === "available" ? "create" : "outline"}
            className={unit.status === "available" ? "shadow-sm" : opaquePill}
          >
            {unit.status}
          </Badge>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-3 pt-8 pb-2.5">
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-white">
            View details <ArrowRight className="size-3.5" />
          </span>
        </div>
      </Link>
      <CardContent className="flex flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold">{unit.unitNo}</p>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin aria-hidden className="size-3 shrink-0" />
              <span className="truncate">
                {project?.location.zone ?? "—"}, {project?.location.city ?? "Bengaluru"}
              </span>
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">
            {unit.propertyType}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border pt-3 text-xs">
          <div>
            <p className="text-muted-foreground">Carpet area</p>
            <p className="font-tabular font-medium text-foreground">{unit.areas.carpet} sq.ft</p>
          </div>
          <div className="min-w-0">
            <p className="text-muted-foreground">Project</p>
            <p className="truncate font-medium text-foreground">{project?.name ?? "—"}</p>
          </div>
        </div>
        <p className="font-tabular text-base font-semibold text-foreground">
          {formatRupeesCompact(totalCost(unit.pricing))} total
        </p>
      </CardContent>
    </Card>
  );
}
