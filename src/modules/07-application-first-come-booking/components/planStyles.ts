/** Shared sizing/color rules between the floor plan and its legend — F06-003. */

export function bhkBucket(propertyType: string): 1 | 2 | 3 {
  const match = /^(\d+)\s*BHK/i.exec(propertyType.trim());
  const n = match ? Number(match[1]) : 2;
  return n <= 1 ? 1 : n === 2 ? 2 : 3;
}

export const BHK_LABEL: Record<1 | 2 | 3, string> = {
  1: "1 BHK",
  2: "2 BHK",
  3: "3 BHK",
};

/**
 * Room *width* on the floor plate scales with BHK — 3BHK widest, 1BHK
 * narrowest (% of the building box). Color is reserved for availability
 * status instead, so a room's fill always says "can I book this."
 */
export const BHK_WIDTH_PERCENT: Record<1 | 2 | 3, number> = {
  3: 26,
  2: 18,
  1: 14,
};

const FACING_LETTERS: Record<string, string> = {
  north: "N",
  south: "S",
  east: "E",
  west: "W",
  northeast: "NE",
  northwest: "NW",
  southeast: "SE",
  southwest: "SW",
};

export function facingLetter(facing?: string): string | undefined {
  if (!facing) return undefined;
  return FACING_LETTERS[facing.toLowerCase()] ?? facing.slice(0, 2).toUpperCase();
}

export type RoomStatus = "available" | "hold" | "booked" | "selected";

export function roomStatusFor(status: string, isSelected: boolean): RoomStatus {
  if (isSelected) return "selected";
  if (status === "payment-in-progress") return "hold";
  if (status === "available") return "available";
  return "booked";
}

export const ROOM_STATUS_CLASSES: Record<RoomStatus, string> = {
  available: "border-badge-create/50 bg-badge-create/10 hover:bg-badge-create/20",
  hold: "border-badge-approve/50 bg-badge-approve/15",
  booked: "border-destructive/40 bg-destructive/10",
  selected: "border-primary bg-primary text-primary-foreground shadow-sm",
};

export const ROOM_STATUS_DOT_CLASSES: Record<RoomStatus, string> = {
  available: "bg-badge-create",
  hold: "bg-badge-approve",
  booked: "bg-destructive",
  selected: "bg-primary",
};
