/** Fixtures — F04-001/002/003/004/005. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { ParkingSlot, Unit, UnitChangeRequest, UnitDocument, UnitLayout, UnitStatus } from "@/domain/types";

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

/**
 * Krishna Greens-style floor plate: 8 units per floor, laid out as two rows
 * of four around a central lift/stair core (F06-003's Select Property
 * picker). `slot` 1-8 is reading position; edge slots are the larger 3BHK
 * corner units, inner slots the 2BHK units — same pattern the reference
 * design's Tower A / Floor 5 plate shows.
 */
const SLOT_SUFFIX = [1, 2, 3, 4, 8, 7, 6, 5]; // slot index -> unit-number suffix, matches "501-504 / 508-505"
const EDGE_SLOTS = new Set([1, 4, 5, 8]);

/** A few units per tower deliberately not "available" — demonstrates the picker's status legend. */
const STATUS_OVERRIDES: Record<string, UnitStatus> = {
  "A-3-3": "payment-in-progress", // Hold
  "A-3-4": "booked",
  "B-2-7": "payment-in-progress",
  "B-4-1": "booked",
};

/** F04-003 sample documents for UNIT-A201 — a floor plan (v1) and a photograph (v1 superseded by v2). Keyed like STATUS_OVERRIDES ("tower-floor-slot"). */
const DOCUMENT_OVERRIDES: Record<string, UnitDocument[]> = {
  "A-2-1": [
    {
      id: "UDOC-0001",
      lineageId: "UDOC-0001",
      unitId: "UNIT-A201",
      documentType: "floor-plan",
      title: "A-201 Floor Plan",
      fileName: "a-201-floor-plan-v1.pdf",
      fileSize: 850_000,
      version: 1,
      uploadedBy: "Engineering Officer",
      uploadedAt: daysAgo(20),
      downloads: [],
    },
    {
      id: "UDOC-0002",
      lineageId: "UDOC-0002",
      unitId: "UNIT-A201",
      documentType: "photograph",
      title: "A-201 Living Room",
      description: "Taken ahead of publish.",
      fileName: "a-201-living-room-v1.jpg",
      fileSize: 980_000,
      version: 1,
      uploadedBy: "Engineering Officer",
      uploadedAt: daysAgo(18),
      downloads: [{ id: "UDOCDL-0001", downloadedAt: daysAgo(15), downloadedBy: "Housing Estate Officer" }],
    },
    {
      id: "UDOC-0003",
      lineageId: "UDOC-0002",
      unitId: "UNIT-A201",
      documentType: "photograph",
      title: "A-201 Living Room",
      description: "Retaken after final paint finish.",
      fileName: "a-201-living-room-v2.jpg",
      fileSize: 1_240_000,
      version: 2,
      replacementReason: "Original photo was taken before final paint finish.",
      uploadedBy: "Engineering Officer",
      uploadedAt: daysAgo(3),
      downloads: [],
    },
  ],
};

const FLAT_AMENITIES: Record<"2BHK" | "3BHK", string[]> = {
  "2BHK": ["Modular kitchen", "Wooden flooring in bedroom", "False ceiling", "Power backup", "Video door phone"],
  "3BHK": [
    "Modular kitchen",
    "Wooden flooring in bedroom",
    "False ceiling",
    "Power backup",
    "Video door phone",
    "Wardrobes in all bedrooms",
    "Premium bath fittings",
  ],
};

function layoutFor(bhk: "2BHK" | "3BHK"): UnitLayout {
  return bhk === "3BHK"
    ? { bedrooms: 3, bathrooms: 3, balconies: 2, parking: "Covered" }
    : { bedrooms: 2, bathrooms: 2, balconies: 1, parking: "Covered" };
}

function pricingFor(bhk: "2BHK" | "3BHK", floor: number): Unit["pricing"] {
  const base = bhk === "3BHK" ? 5600000 : 4200000;
  const basePrice = base + floor * 40000;
  return {
    basePrice,
    bookingAmount: Math.round(basePrice * 0.05 / 10000) * 10000,
    gst: Math.round(basePrice * 0.05),
    registrationCharge: Math.round(basePrice * 0.035),
    maintenanceCharge: bhk === "3BHK" ? 60000 : 50000,
    otherCharges: bhk === "3BHK" ? 45000 : 40000,
  };
}

function generateFlatUnits(projectId: string, tower: string, floors: number[], baseIndex: number): Unit[] {
  const units: Unit[] = [];
  let idx = baseIndex;
  for (const floor of floors) {
    for (let slot = 1; slot <= 8; slot++) {
      const suffix = SLOT_SUFFIX[slot - 1];
      const bhk: "2BHK" | "3BHK" = EDGE_SLOTS.has(slot) ? "3BHK" : "2BHK";
      const isLeftSide = slot <= 2 || slot === 5 || slot === 6;
      const facing = tower === "A" ? (isLeftSide ? "East" : "West") : isLeftSide ? "North" : "South";
      const status = STATUS_OVERRIDES[`${tower}-${floor}-${slot}`] ?? "available";
      idx += 1;
      units.push({
        id: `UNIT-${tower}${floor}${String(suffix).padStart(2, "0")}`,
        projectId,
        unitNo: `${tower}-${floor}${String(suffix).padStart(2, "0")}`,
        propertyType: bhk,
        areas:
          bhk === "3BHK"
            ? { carpet: 1150 + floor * 4, builtUp: 1320 + floor * 4 }
            : { carpet: 850 + floor * 3, builtUp: 980 + floor * 3 },
        facing,
        constructionStatus: floor <= 3 ? "Ready to move" : "Under construction",
        tower,
        floor,
        positionOnFloor: slot,
        layout: layoutFor(bhk),
        amenities: FLAT_AMENITIES[bhk],
        pricing: pricingFor(bhk, floor),
        status,
        listedDate: `2026-0${1 + (idx % 6)}-${String(1 + (idx % 27)).padStart(2, "0")}`,
        documents: DOCUMENT_OVERRIDES[`${tower}-${floor}-${slot}`] ?? [],
        statusOverrides: [],
      });
    }
  }
  return units;
}

/**
 * 20-slot ground-floor parking pool. One pool per tower for flat projects
 * (`tower` set); one project-wide pool for villa projects (`tower`
 * undefined, since `Unit.tower` doesn't exist there either). Every 6th slot
 * starts pre-booked for realism, matching how unit fixtures vary status.
 */
const PARKING_SLOT_PRICE = 150_000;

function generateParkingSlots(projectId: string, tower: string | undefined, count = 20): ParkingSlot[] {
  const slots: ParkingSlot[] = [];
  for (let n = 1; n <= count; n++) {
    slots.push({
      id: `PARK-${projectId}-${tower ?? "V"}-${String(n).padStart(2, "0")}`,
      projectId,
      tower,
      slotNo: `P-${String(n).padStart(2, "0")}`,
      price: PARKING_SLOT_PRICE,
      status: n % 6 === 0 ? "booked" : "available",
    });
  }
  return slots;
}

const FLAT_UNITS: Unit[] = [
  ...generateFlatUnits("PRJ-0001", "A", [2, 3, 4, 5], 0),
  ...generateFlatUnits("PRJ-0001", "B", [2, 3, 4], 100),
];

const VILLA_UNITS: Unit[] = [
  {
    id: "UNIT-2001",
    projectId: "PRJ-0002",
    unitNo: "V-12",
    propertyType: "3BHK Villa",
    areas: { carpet: 1800, builtUp: 2100 },
    facing: "South",
    constructionStatus: "Ready to move",
    layout: { bedrooms: 3, bathrooms: 4, balconies: 3, parking: "Open" },
    amenities: ["Modular kitchen", "Private garden", "Solar water heating", "Rainwater harvesting", "Servant room", "Power backup"],
    pricing: { basePrice: 9800000, bookingAmount: 500000, gst: 490000, registrationCharge: 350000, maintenanceCharge: 80000, otherCharges: 60000 },
    status: "available",
    listedDate: "2026-06-20",
    documents: [],
    statusOverrides: [],
  },
  {
    id: "UNIT-2002",
    projectId: "PRJ-0002",
    unitNo: "V-15",
    propertyType: "2BHK Villa",
    areas: { carpet: 1400, builtUp: 1600 },
    facing: "East",
    constructionStatus: "Ready to move",
    layout: { bedrooms: 2, bathrooms: 3, balconies: 2, parking: "Open" },
    amenities: ["Modular kitchen", "Private garden", "Solar water heating", "Power backup"],
    pricing: { basePrice: 7200000, bookingAmount: 360000, gst: 360000, registrationCharge: 260000, maintenanceCharge: 70000, otherCharges: 50000 },
    // "booked" — Module 07's BKG-DEMO002 is a confirmed booking against this
    // unit (CAN-DEMO003 then requests its cancellation); F10-004's Inventory
    // Release Queue is what flips this back to "available" on release.
    status: "booked",
    listedDate: "2026-06-05",
    documents: [],
    statusOverrides: [],
  },
  {
    id: "UNIT-2003",
    projectId: "PRJ-0002",
    unitNo: "V-18",
    propertyType: "3BHK Villa",
    areas: { carpet: 1850, builtUp: 2150 },
    facing: "North",
    constructionStatus: "Ready to move",
    layout: { bedrooms: 3, bathrooms: 4, balconies: 3, parking: "Open" },
    amenities: ["Modular kitchen", "Private garden", "Solar water heating", "Rainwater harvesting", "Servant room", "Power backup"],
    pricing: { basePrice: 10200000, bookingAmount: 510000, gst: 510000, registrationCharge: 360000, maintenanceCharge: 80000, otherCharges: 60000 },
    status: "booked",
    listedDate: "2026-05-28",
    documents: [],
    statusOverrides: [],
  },
  {
    id: "UNIT-2004",
    projectId: "PRJ-0002",
    unitNo: "V-21",
    propertyType: "2BHK Villa",
    areas: { carpet: 1420, builtUp: 1620 },
    facing: "West",
    constructionStatus: "Under construction",
    layout: { bedrooms: 2, bathrooms: 3, balconies: 2, parking: "Open" },
    amenities: ["Modular kitchen", "Private garden", "Solar water heating", "Power backup"],
    pricing: { basePrice: 7350000, bookingAmount: 370000, gst: 368000, registrationCharge: 265000, maintenanceCharge: 70000, otherCharges: 50000 },
    status: "available",
    listedDate: "2026-07-02",
    documents: [],
    statusOverrides: [],
  },
];

export const UNITS: Unit[] = [...FLAT_UNITS, ...VILLA_UNITS];

export const PARKING_SLOTS: ParkingSlot[] = [
  ...generateParkingSlots("PRJ-0001", "A"),
  ...generateParkingSlots("PRJ-0001", "B"),
  ...generateParkingSlots("PRJ-0002", undefined),
];

/**
 * F04-005 sample change requests, spanning every stage of the two-step
 * approve-then-release worklist. `UnitChangeRequest.tsx` (screens.md's
 * screen 8) is what creates these live going forward; this seed just gives
 * the Change Approval Worklist (screen 9) something to show on first load.
 */
export const UNIT_CHANGE_REQUESTS: UnitChangeRequest[] = [
  {
    id: "UCR-0001",
    unitId: "UNIT-A201",
    requestedBy: "Accounts Officer",
    requestedAt: daysAgo(4),
    reason: "Revised maintenance charge per FY26-27 society AGM resolution.",
    before: { pricing: { basePrice: 5680000, bookingAmount: 280000, gst: 284000, registrationCharge: 198800, maintenanceCharge: 60000, otherCharges: 45000 } },
    after: { pricing: { basePrice: 5680000, bookingAmount: 280000, gst: 284000, registrationCharge: 198800, maintenanceCharge: 66000, otherCharges: 45000 } },
    supportingDocuments: [],
    status: "pending",
    assignedApproverLevel: 1,
    history: [{ id: "UCR-0001-1", action: "Submitted", actor: "Accounts Officer", at: daysAgo(4), remarks: "Revised maintenance charge per FY26-27 society AGM resolution." }],
  },
  {
    id: "UCR-0002",
    unitId: "UNIT-A401",
    requestedBy: "Engineering Officer",
    requestedAt: daysAgo(2),
    reason: "Site survey correction after final handover inspection; construction completed ahead of schedule.",
    before: { facing: "East", constructionStatus: "Under construction" },
    after: { facing: "North-East", constructionStatus: "Ready to move" },
    supportingDocuments: [],
    status: "pending",
    assignedApproverLevel: 1,
    history: [{ id: "UCR-0002-1", action: "Submitted", actor: "Engineering Officer", at: daysAgo(2), remarks: "Site survey correction after final handover inspection; construction completed ahead of schedule." }],
  },
  {
    id: "UCR-0003",
    unitId: "UNIT-B201",
    requestedBy: "Engineering Officer",
    requestedAt: daysAgo(6),
    reason: "Chimney and hob confirmed as included fit-out per final handover checklist.",
    before: { amenities: FLAT_AMENITIES["3BHK"] },
    after: { amenities: [...FLAT_AMENITIES["3BHK"], "Chimney with hob"] },
    supportingDocuments: [],
    status: "approved",
    assignedApproverLevel: 1,
    history: [
      { id: "UCR-0003-1", action: "Submitted", actor: "Engineering Officer", at: daysAgo(6), remarks: "Chimney and hob confirmed as included fit-out per final handover checklist." },
      { id: "UCR-0003-2", action: "Approved", actor: "Housing Estate Officer", at: daysAgo(2), remarks: "Approved — proceed to release." },
    ],
  },
  {
    id: "UCR-0004",
    unitId: "UNIT-2001",
    requestedBy: "Accounts Officer",
    requestedAt: daysAgo(20),
    reason: "Price revision approved after Q1 cost review.",
    before: { pricing: { basePrice: 9500000, bookingAmount: 500000, gst: 490000, registrationCharge: 350000, maintenanceCharge: 80000, otherCharges: 60000 } },
    after: { pricing: { basePrice: 9800000, bookingAmount: 500000, gst: 490000, registrationCharge: 350000, maintenanceCharge: 80000, otherCharges: 60000 } },
    supportingDocuments: [],
    status: "released",
    assignedApproverLevel: 1,
    history: [
      { id: "UCR-0004-1", action: "Submitted", actor: "Accounts Officer", at: daysAgo(20), remarks: "Price revision approved after Q1 cost review." },
      { id: "UCR-0004-2", action: "Approved", actor: "Housing Estate Officer", at: daysAgo(16), remarks: "Approved." },
      { id: "UCR-0004-3", action: "Released", actor: "Housing Estate Officer", at: daysAgo(15), remarks: "Released to published listing." },
    ],
  },
  {
    id: "UCR-0005",
    unitId: "UNIT-2004",
    requestedBy: "Engineering Officer",
    requestedAt: daysAgo(7),
    reason: "Engineering team requests marking unit ready ahead of final inspection sign-off.",
    before: { constructionStatus: "Under construction" },
    after: { constructionStatus: "Ready to move" },
    supportingDocuments: [],
    status: "rejected",
    history: [
      { id: "UCR-0005-1", action: "Submitted", actor: "Engineering Officer", at: daysAgo(7), remarks: "Engineering team requests marking unit ready ahead of final inspection sign-off." },
      { id: "UCR-0005-2", action: "Rejected", actor: "Housing Estate Officer", at: daysAgo(5), remarks: "Final inspection certificate not yet issued — resubmit once available." },
    ],
  },
  {
    id: "UCR-0006",
    unitId: "UNIT-A202",
    requestedBy: "Engineering Officer",
    requestedAt: daysAgo(10),
    reason: "Carpet area correction after resurvey; drawings updated to reflect final construction.",
    before: { areas: { carpet: 856, builtUp: 986 } },
    after: { areas: { carpet: 860, builtUp: 990 } },
    supportingDocuments: [],
    status: "sent-back",
    history: [
      { id: "UCR-0006-1", action: "Submitted", actor: "Engineering Officer", at: daysAgo(10), remarks: "Carpet area correction after resurvey; drawings updated to reflect final construction." },
      { id: "UCR-0006-2", action: "Sent back for clarification", actor: "Housing Estate Officer", at: daysAgo(8), remarks: "Resurvey report reference missing — attach the signed report and resubmit." },
    ],
  },
];
