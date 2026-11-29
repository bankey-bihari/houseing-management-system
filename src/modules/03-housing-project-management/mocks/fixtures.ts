/** Fixtures — F03-001/002/003. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { Project, ProjectDocument } from "@/domain/types";

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}

/** F03-002 sample project documents — PRJ-0001's layout plan (v1) and brochure (v1 superseded by v2). */
const PRJ_0001_DOCUMENTS: ProjectDocument[] = [
  {
    id: "PDOC-0001",
    lineageId: "PDOC-0001",
    projectId: "PRJ-0001",
    documentType: "layout-plan",
    title: "Kaveri Nagar Phase II — Master Layout",
    fileName: "kaveri-nagar-layout-v1.pdf",
    fileSize: 2_150_000,
    version: 1,
    uploadedBy: "Engineering Officer",
    uploadedAt: daysAgo(40),
    downloads: [],
  },
  {
    id: "PDOC-0002",
    lineageId: "PDOC-0002",
    projectId: "PRJ-0001",
    documentType: "brochure",
    title: "Kaveri Nagar Phase II — Sales Brochure",
    description: "Initial brochure ahead of publish.",
    fileName: "kaveri-nagar-brochure-v1.pdf",
    fileSize: 4_800_000,
    version: 1,
    uploadedBy: "Engineering Officer",
    uploadedAt: daysAgo(38),
    downloads: [{ id: "PDOCDL-0001", downloadedAt: daysAgo(20), downloadedBy: "Housing/Estate Officer" }],
  },
  {
    id: "PDOC-0003",
    lineageId: "PDOC-0002",
    projectId: "PRJ-0001",
    documentType: "brochure",
    title: "Kaveri Nagar Phase II — Sales Brochure",
    description: "Updated pricing and amenities section.",
    fileName: "kaveri-nagar-brochure-v2.pdf",
    fileSize: 5_100_000,
    version: 2,
    replacementReason: "Amenities list and pricing updated ahead of publish.",
    uploadedBy: "Engineering Officer",
    uploadedAt: daysAgo(31),
    downloads: [],
  },
];

export const PROJECTS: Project[] = [
  {
    id: "PRJ-0001",
    name: "Kaveri Nagar Phase II",
    type: "Flats",
    layout: "2 BHK, 3 BHK",
    location: { zone: "East", city: "Bengaluru", phase: "II" },
    unitCounts: { total: 240 },
    amenities: ["Clubhouse", "Park", "Underground parking"],
    documents: PRJ_0001_DOCUMENTS,
    status: "published",
    history: [
      { id: "PRH-0001-1", action: "Submitted for approval", actor: "Engineering Officer", at: daysAgo(35) },
      { id: "PRH-0001-2", action: "Approved", actor: "Approver", at: daysAgo(32) },
    ],
    publishHistory: [
      { id: "PPH-0001-1", action: "Published", actor: "Engineering Officer", at: daysAgo(30), remarks: "Approved and released for booking." },
    ],
  },
  {
    id: "PRJ-0002",
    name: "Arkavathy Layout",
    type: "Villas",
    layout: "3 BHK Villa",
    location: { zone: "West", city: "Bengaluru" },
    unitCounts: { total: 60 },
    amenities: ["Gated community", "Park"],
    documents: [],
    status: "published",
    history: [
      { id: "PRH-0002-1", action: "Submitted for approval", actor: "Engineering Officer", at: daysAgo(48) },
      { id: "PRH-0002-2", action: "Approved", actor: "Approver", at: daysAgo(46) },
    ],
    publishHistory: [
      { id: "PPH-0002-1", action: "Published", actor: "Engineering Officer", at: daysAgo(45) },
    ],
  },
  {
    id: "PRJ-0003",
    name: "Nandi Hills Extension",
    type: "Flats",
    layout: "1 BHK, 2 BHK",
    location: { zone: "North", city: "Bengaluru" },
    unitCounts: { total: 120 },
    amenities: ["Clubhouse", "Gym"],
    documents: [],
    status: "draft",
    history: [],
    publishHistory: [],
  },
  {
    id: "PRJ-0004",
    name: "Yelahanka Heights",
    type: "Flats",
    layout: "2 BHK, 3 BHK, 4 BHK",
    location: { zone: "North", city: "Bengaluru", phase: "I" },
    unitCounts: { total: 96 },
    amenities: ["Clubhouse", "Solar power", "Rainwater harvesting"],
    documents: [],
    status: "pending-approval",
    assignedApproverLevel: 1,
    history: [
      { id: "PRH-0004-1", action: "Submitted for approval", actor: "Engineering Officer", at: daysAgo(3) },
    ],
    publishHistory: [],
  },
];
