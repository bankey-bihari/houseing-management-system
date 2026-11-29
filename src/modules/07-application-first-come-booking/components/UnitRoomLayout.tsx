import { Home } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import type { Unit } from "@/domain/types";
import { bhkBucket } from "./planStyles";

type RoomType = "bedroom" | "living" | "kitchen" | "toilet" | "balcony" | "foyer";

interface RoomSpec {
  area: string;
  name: string;
  type: RoomType;
  /** Share of the unit's real carpet area — an illustrative apportionment, not an as-built plan. */
  share: number;
}

interface RoomTemplate {
  columns: string;
  rows: string;
  areas: string[];
  rooms: RoomSpec[];
}

const ROOM_TYPE_CLASSES: Record<RoomType, string> = {
  bedroom: "border-border bg-background",
  living: "border-border bg-background",
  kitchen: "border-badge-approve/40 bg-badge-approve/15",
  toilet: "border-primary/30 bg-primary/10",
  balcony: "border-badge-create/40 bg-badge-create/10",
  foyer: "border-border bg-muted",
};

const TEMPLATES: Record<1 | 2 | 3, RoomTemplate> = {
  3: {
    columns: "38% 24% 38%",
    rows: "15% 15% 17.5% 17.5% 35%",
    areas: [
      "master toilet  bed2",
      "master foyer   bed2",
      "living living  balcony",
      "living living  toilet2",
      "kitchen bed3   utility",
    ],
    rooms: [
      { area: "master", name: "Master Bedroom", type: "bedroom", share: 0.2 },
      { area: "toilet", name: "Attached Toilet", type: "toilet", share: 0.04 },
      { area: "bed2", name: "Bedroom 2", type: "bedroom", share: 0.15 },
      { area: "foyer", name: "Foyer", type: "foyer", share: 0.03 },
      { area: "living", name: "Living & Dining", type: "living", share: 0.28 },
      { area: "balcony", name: "Balcony 1", type: "balcony", share: 0.02 },
      { area: "toilet2", name: "Common Toilet", type: "toilet", share: 0.04 },
      { area: "kitchen", name: "Kitchen", type: "kitchen", share: 0.1 },
      { area: "bed3", name: "Bedroom 3", type: "bedroom", share: 0.13 },
      { area: "utility", name: "Utility Balcony", type: "balcony", share: 0.01 },
    ],
  },
  2: {
    columns: "50% 50%",
    rows: "28% 32% 24% 16%",
    areas: ["master bed2", "living living", "kitchen toilet", "balcony balcony"],
    rooms: [
      { area: "master", name: "Master Bedroom", type: "bedroom", share: 0.26 },
      { area: "bed2", name: "Bedroom 2", type: "bedroom", share: 0.2 },
      { area: "living", name: "Living & Dining", type: "living", share: 0.32 },
      { area: "kitchen", name: "Kitchen", type: "kitchen", share: 0.12 },
      { area: "toilet", name: "Toilet", type: "toilet", share: 0.06 },
      { area: "balcony", name: "Balcony", type: "balcony", share: 0.04 },
    ],
  },
  1: {
    columns: "50% 50%",
    rows: "40% 36% 24%",
    areas: ["bedroom living", "kitchen toilet", "balcony balcony"],
    rooms: [
      { area: "bedroom", name: "Bedroom", type: "bedroom", share: 0.34 },
      { area: "living", name: "Living & Dining", type: "living", share: 0.38 },
      { area: "kitchen", name: "Kitchen", type: "kitchen", share: 0.14 },
      { area: "toilet", name: "Toilet", type: "toilet", share: 0.08 },
      { area: "balcony", name: "Balcony", type: "balcony", share: 0.06 },
    ],
  },
};

/**
 * Per-unit internal room breakdown, shown once a unit is picked (F06-003).
 * No BDA feature spec models room-by-room dimensions, so this renders a
 * representative layout for the unit's BHK type with areas apportioned from
 * its real carpet area — labelled "typical", not an as-built plan.
 */
export function UnitRoomLayout({ unit }: { unit?: Unit }) {
  if (!unit) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Typical Room Layout</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
          <Home aria-hidden className="size-6" />
          Select a unit to see its typical room layout.
        </CardContent>
      </Card>
    );
  }

  const bhk = bhkBucket(unit.propertyType);
  const template = TEMPLATES[bhk];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Typical Room Layout</CardTitle>
        <CardDescription>
          {unit.propertyType} · {unit.areas.carpet} sq.ft carpet — illustrative room split, not the as-built plan
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="aspect-[4/5] w-full">
          <div
            className="grid size-full gap-0.5 overflow-hidden rounded-md border border-border bg-border"
            style={{
              gridTemplateColumns: template.columns,
              gridTemplateRows: template.rows,
              gridTemplateAreas: template.areas.map((row) => `"${row}"`).join(" "),
            }}
          >
            {template.rooms.map((room) => (
              <div
                key={room.area}
                style={{ gridArea: room.area }}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 border p-1 text-center",
                  ROOM_TYPE_CLASSES[room.type],
                )}
              >
                <span className="text-[9px] leading-tight font-medium">{room.name}</span>
                <span className="text-[8px] text-muted-foreground">≈{Math.round(unit.areas.carpet * room.share)} sq.ft</span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
