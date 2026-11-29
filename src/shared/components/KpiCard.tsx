import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";

/**
 * KpiCard — doc 03 §2.3 library component for the Module 14 dashboards
 * (F14-002–005). Gradient is confined to the accent bar (the one KpiCard
 * surface doc 05 §"gradient" allows) and the value always renders in
 * tabular numerals (doc 05: applied by KpiCard automatically, not opted
 * into per-screen).
 */
export function KpiCard({
  label,
  value,
  sublabel,
  trend,
  icon: Icon,
  href,
}: {
  label: string;
  value: ReactNode;
  sublabel?: string;
  /** Fractional period-over-period change, e.g. 0.12 → "+12%" (modules/14 mock-data.md KpiResult). */
  trend?: number;
  icon?: ComponentType<{ className?: string }>;
  /** Authorized drill-through target — omit and the card renders static (F14-002 "authorized drill-through"). */
  href?: string;
}) {
  const card = (
    <Card className="relative gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-md">
      <div aria-hidden className="absolute inset-y-0 left-0 w-1 [background:var(--gradient-primary)]" />
      <CardContent className="flex flex-col gap-1 p-4 pl-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</span>
          {Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" /> : null}
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
          {trend !== undefined ? (
            <Badge variant={trend >= 0 ? "approve" : "destructive"} className="tabular-nums">
              {trend >= 0 ? <TrendingUp /> : <TrendingDown />}
              {trend >= 0 ? "+" : ""}
              {Math.round(trend * 100)}%
            </Badge>
          ) : null}
        </div>
        {sublabel ? <span className="text-xs text-muted-foreground">{sublabel}</span> : null}
        {href ? (
          <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary">
            View register <ArrowUpRight className="size-3" />
          </span>
        ) : null}
      </CardContent>
    </Card>
  );

  return href ? (
    <Link to={href} className="group block rounded-xl focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
      {card}
    </Link>
  ) : (
    card
  );
}
