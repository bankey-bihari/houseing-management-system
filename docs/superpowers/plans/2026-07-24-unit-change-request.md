# Post-Publish Unit Change Request Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the F04-005 "Propose Change" screen — an officer edits a published unit's core details/pricing, sees a before/after diff, gives a reason, attaches supporting documents, and submits a `pending` `UnitChangeRequest` without touching the live `Unit` record.

**Architecture:** New domain types + a second gateway object (`changeRequestsGateway`) in module 04's existing `mocks/gateway.ts`, a new screen component using React Hook Form + Zod (same pattern as `UnitCreateEdit`), a new route, and a one-line Actions-column addition to `UnitRegister`.

**Tech Stack:** React 19, TypeScript, React Hook Form + Zod, TanStack Query, shadcn/ui, React Router (data router).

## Global Constraints

- No hardcoded colors — only semantic tokens (`CLAUDE.md`).
- Derived fields are never stored — diff is computed at render time, not persisted.
- No real backend — everything goes through the mock `db`/gateway layer.
- Module folder mirrors spec folder exactly (`src/modules/04-flats-villas-inventory-status/`).
- No test framework exists in this repo — verification per task is `cd bda-hms-frontend && npx tsc -b --noEmit`, not a test run.
- This screen only creates the change-request record; it never mutates the live `Unit`, and it does not build the Change Approval Worklist (out of scope, per the approved design doc `docs/superpowers/specs/2026-07-24-unit-change-request-design.md`).

---

### Task 1: Domain types for change requests

**Files:**
- Modify: `bda-hms-frontend/src/domain/types.ts` (append after the `Unit` interface, currently ending around line 310)

**Interfaces:**
- Produces: `UnitChangeRequestStatus`, `UnitChangeRequestHistoryEntry`, `UnitChangeRequest` — consumed by Task 2 (gateway) and Task 4 (screen).

- [ ] **Step 1: Add the types**

Insert immediately after the closing `}` of the `Unit` interface:

```ts
export type UnitChangeRequestStatus = "pending" | "approved" | "rejected" | "sent-back";

/** F04-005 — one submit/approve/reject/send-back entry in a change request's history. This pass only ever produces "Submitted". */
export interface UnitChangeRequestHistoryEntry {
  id: string;
  action: string;
  actor: string;
  at: string;
  remarks?: string;
}

/**
 * F04-005 — a proposed change to a published unit's details/pricing/media,
 * pending configured approval. Kept as its own table (not nested on `Unit`)
 * so a future Change Approval Worklist can list pending requests across all
 * units the same way `ProjectApprovalWorklist` lists projects by status.
 * `before`/`after` only carry the fields the officer actually changed —
 * both partials share the same key set.
 */
export interface UnitChangeRequest {
  id: string;
  unitId: string;
  requestedBy: string;
  requestedAt: string;
  reason: string;
  before: Partial<Unit>;
  after: Partial<Unit>;
  supportingDocuments: UnitDocument[];
  status: UnitChangeRequestStatus;
  history: UnitChangeRequestHistoryEntry[];
}
```

- [ ] **Step 2: Type-check**

Run: `cd bda-hms-frontend && npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add bda-hms-frontend/src/domain/types.ts
git commit -m "Add UnitChangeRequest domain types for F04-005"
```

---

### Task 2: `changeRequestsGateway`

**Files:**
- Modify: `bda-hms-frontend/src/modules/04-flats-villas-inventory-status/mocks/gateway.ts`

**Interfaces:**
- Consumes: `UnitChangeRequest`, `UnitChangeRequestHistoryEntry` (Task 1); `db`/`delay`/`LATENCY` (existing imports already in this file).
- Produces: `changeRequestsGateway.listByUnit(unitId: string): Promise<UnitChangeRequest[]>`, `changeRequestsGateway.propose(input): Promise<UnitChangeRequest>` — consumed by Task 4 (screen).

- [ ] **Step 1: Add the table seed and gateway**

Modify the top of the file to add the new import and empty-seed the table, then append the gateway object at the end:

```ts
import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { Unit, UnitChangeRequest } from "@/domain/types";
import { UNITS } from "./fixtures";

db.table<Unit>("units").seed(UNITS);
db.table<UnitChangeRequest>("unitChangeRequests").seed([]);
```

(Keep the existing `newUnitId` function and `unitsGateway` export unchanged, below this.)

Append after `unitsGateway`:

```ts
function newChangeRequestId(): string {
  return `UCR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export const changeRequestsGateway = {
  async listByUnit(unitId: string): Promise<UnitChangeRequest[]> {
    await delay(LATENCY.read);
    return db
      .table<UnitChangeRequest>("unitChangeRequests")
      .list()
      .filter((r) => r.unitId === unitId)
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },
  async propose(input: {
    unitId: string;
    requestedBy: string;
    reason: string;
    before: Partial<Unit>;
    after: Partial<Unit>;
    supportingDocuments: UnitChangeRequest["supportingDocuments"];
  }): Promise<UnitChangeRequest> {
    await delay(LATENCY.write);
    const now = new Date().toISOString();
    const id = newChangeRequestId();
    return db.table<UnitChangeRequest>("unitChangeRequests").insert({
      id,
      unitId: input.unitId,
      requestedBy: input.requestedBy,
      requestedAt: now,
      reason: input.reason,
      before: input.before,
      after: input.after,
      supportingDocuments: input.supportingDocuments,
      status: "pending",
      history: [{ id: `${id}-1`, action: "Submitted", actor: input.requestedBy, at: now }],
    });
  },
};
```

- [ ] **Step 2: Type-check**

Run: `cd bda-hms-frontend && npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add bda-hms-frontend/src/modules/04-flats-villas-inventory-status/mocks/gateway.ts
git commit -m "Add changeRequestsGateway for F04-005 proposal flow"
```

---

### Task 3: `UnitChangeRequest` screen

**Files:**
- Create: `bda-hms-frontend/src/modules/04-flats-villas-inventory-status/screens/UnitChangeRequest.tsx`

**Interfaces:**
- Consumes: `unitsGateway.get`, `changeRequestsGateway.listByUnit`/`propose` (Task 2); `projectsGateway.get` (`@/modules/03-housing-project-management/mocks/gateway`, existing); `formatRupees` (`@/shared/lib/format`, existing); `FileUpload`/`UploadedFile` (`@/shared/components/FileUpload`, existing); `Timeline`/`TimelineStep` (`@/shared/components/Timeline`, existing); `usePermission("04")`, `useIdentity()` (existing).
- Produces: `export function UnitChangeRequest()` — consumed by Task 4 (route) and Task 5 (register link, indirectly via the route path).

- [ ] **Step 1: Write the component**

```tsx
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, FileQuestion, ShieldOff } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { formatRupees } from "@/shared/lib/format";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Timeline, type TimelineStep } from "@/shared/components/Timeline";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

import { unitsGateway, changeRequestsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import type { Unit, UnitChangeRequest as UnitChangeRequestRecord } from "@/domain/types";

const PROPERTY_TYPES = ["Flat", "Villa"] as const;
const BHK_OPTIONS = ["1BHK", "2BHK", "3BHK", "4BHK"] as const;
const PARKING_OPTIONS = ["Covered", "Open", "None"] as const;
const CONSTRUCTION_STATUSES = ["Under construction", "Ready to move"] as const;

function parsePropertyType(propertyType: string): { type: (typeof PROPERTY_TYPES)[number]; bhk: (typeof BHK_OPTIONS)[number] } {
  const isVilla = propertyType.includes("Villa");
  const match = propertyType.match(/^(\d+)\s*BHK/i);
  const bhk = (match ? `${match[1]}BHK` : "2BHK") as (typeof BHK_OPTIONS)[number];
  return { type: isVilla ? "Villa" : "Flat", bhk: BHK_OPTIONS.includes(bhk) ? bhk : "2BHK" };
}

function composePropertyType(type: (typeof PROPERTY_TYPES)[number], bhk: string): string {
  return type === "Villa" ? `${bhk} Villa` : bhk;
}

interface FormState {
  type: (typeof PROPERTY_TYPES)[number];
  bhk: (typeof BHK_OPTIONS)[number];
  carpetArea: number;
  builtUpArea: number;
  facing: string;
  constructionStatus: (typeof CONSTRUCTION_STATUSES)[number];
  parking: (typeof PARKING_OPTIONS)[number];
  amenities: string; // comma-separated in the form, split to string[] on diff/submit
  basePrice: number;
  bookingAmount: number;
  gst: number;
  registrationCharge: number;
  maintenanceCharge: number;
  otherCharges: number;
}

function stateFromUnit(unit: Unit): FormState {
  const { type, bhk } = parsePropertyType(unit.propertyType);
  return {
    type,
    bhk,
    carpetArea: unit.areas.carpet,
    builtUpArea: unit.areas.builtUp,
    facing: unit.facing ?? "",
    constructionStatus: CONSTRUCTION_STATUSES.includes(unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
      ? (unit.constructionStatus as (typeof CONSTRUCTION_STATUSES)[number])
      : "Under construction",
    parking: unit.layout.parking,
    amenities: unit.amenities.join(", "),
    basePrice: unit.pricing.basePrice,
    bookingAmount: unit.pricing.bookingAmount,
    gst: unit.pricing.gst,
    registrationCharge: unit.pricing.registrationCharge,
    maintenanceCharge: unit.pricing.maintenanceCharge,
    otherCharges: unit.pricing.otherCharges,
  };
}

const PRICING_FIELDS = ["basePrice", "bookingAmount", "gst", "registrationCharge", "maintenanceCharge", "otherCharges"] as const;

const FIELD_LABEL: Record<keyof FormState, string> = {
  type: "Property Type",
  bhk: "BHK",
  carpetArea: "Carpet Area (sq.ft.)",
  builtUpArea: "Built-up Area (sq.ft.)",
  facing: "Facing",
  constructionStatus: "Construction Status",
  parking: "Parking",
  amenities: "Amenities",
  basePrice: "Base Price",
  bookingAmount: "Booking Amount",
  gst: "GST",
  registrationCharge: "Registration Charge",
  maintenanceCharge: "Maintenance Charge",
  otherCharges: "Other Charges",
};

function formatFieldValue(key: keyof FormState, value: FormState[keyof FormState]): string {
  if ((PRICING_FIELDS as readonly string[]).includes(key)) return formatRupees(Number(value));
  if (key === "carpetArea" || key === "builtUpArea") return `${value} sq.ft.`;
  return String(value);
}

/** Fields that differ between `original` and `current`, keyed by FormState field name. */
function diffFields(original: FormState, current: FormState): (keyof FormState)[] {
  return (Object.keys(original) as (keyof FormState)[]).filter((key) => String(original[key]) !== String(current[key]));
}

/** Builds the Unit-shaped before/after partials the gateway persists, from only the changed FormState fields. */
function toUnitPartials(unit: Unit, changed: (keyof FormState)[], original: FormState, current: FormState): { before: Partial<Unit>; after: Partial<Unit> } {
  const before: Partial<Unit> = {};
  const after: Partial<Unit> = {};

  const touches = (keys: (keyof FormState)[]) => keys.some((k) => changed.includes(k));

  if (touches(["type", "bhk"])) {
    before.propertyType = unit.propertyType;
    after.propertyType = composePropertyType(current.type, current.bhk);
  }
  if (touches(["carpetArea", "builtUpArea"])) {
    before.areas = unit.areas;
    after.areas = { carpet: current.carpetArea, builtUp: current.builtUpArea };
  }
  if (changed.includes("facing")) {
    before.facing = unit.facing;
    after.facing = current.facing || undefined;
  }
  if (changed.includes("constructionStatus")) {
    before.constructionStatus = unit.constructionStatus;
    after.constructionStatus = current.constructionStatus;
  }
  if (touches(["parking", "bhk"]) && changed.includes("parking")) {
    before.layout = unit.layout;
    after.layout = { ...unit.layout, parking: current.parking };
  }
  if (changed.includes("amenities")) {
    before.amenities = unit.amenities;
    after.amenities = current.amenities.split(",").map((a) => a.trim()).filter(Boolean);
  }
  if (touches([...PRICING_FIELDS])) {
    before.pricing = unit.pricing;
    after.pricing = {
      basePrice: current.basePrice,
      bookingAmount: current.bookingAmount,
      gst: current.gst,
      registrationCharge: current.registrationCharge,
      maintenanceCharge: current.maintenanceCharge,
      otherCharges: current.otherCharges,
    };
  }

  return { before, after };
}

const STATUS_LABEL: Record<UnitChangeRequestRecord["status"], string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  "sent-back": "Sent Back",
};

/** F04-005 (scoped) — Post-Publish Unit Change Request: propose a change to a published unit with a before/after diff, reason, and supporting documents. Creates a `pending` UnitChangeRequest only; approval/release is the separate Change Approval Worklist screen, not built here. */
export function UnitChangeRequest() {
  const { unitId } = useParams<{ unitId: string }>();
  const { identity } = useIdentity();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const badge = usePermission("04");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canPropose = badge === "F";

  const [form, setForm] = useState<FormState | null>(null);
  const [reason, setReason] = useState("");
  const [files, setFiles] = useState<UploadedFile[]>([]);

  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", unitId],
    queryFn: () => unitsGateway.get(unitId!),
    enabled: !!unitId && canView,
  });
  const { data: project, isLoading: loadingProject } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit && canView,
  });
  const { data: history } = useQuery({
    queryKey: ["unitChangeRequests", unitId],
    queryFn: () => changeRequestsGateway.listByUnit(unitId!),
    enabled: !!unitId && canView,
  });

  const original = useMemo(() => (unit ? stateFromUnit(unit) : null), [unit]);
  const current = form ?? original;

  const proposeMutation = useMutation({
    mutationFn: (input: { before: Partial<Unit>; after: Partial<Unit>; reason: string; supportingDocuments: UnitChangeRequestRecord["supportingDocuments"] }) =>
      changeRequestsGateway.propose({
        unitId: unit!.id,
        requestedBy: identity.label,
        reason: input.reason,
        before: input.before,
        after: input.after,
        supportingDocuments: input.supportingDocuments,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["unitChangeRequests", unitId] });
      toast.success("Change request submitted");
      navigate("..");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Change Request not available"
          description="This identity has no access to Module 04 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (loadingUnit || loadingProject) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!unit) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit not found"
          description={`No unit exists with reference ${unitId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="../..">Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (project?.status !== "published") {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Unit is not published"
          description="A change request only applies to a unit whose project has been published — F04-005's published-unit-required rule."
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  if (!canPropose || !original || !current) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Propose change not available"
          description="Only an authorised officer (Engineering Section) can propose a post-publish change."
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Unit Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const changed = diffFields(original, current);
  const canSubmit = changed.length > 0 && reason.trim().length > 0 && !proposeMutation.isPending;

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm({ ...(current as FormState), [key]: value });
  }

  function onSubmit() {
    const { before, after } = toUnitPartials(unit!, changed, original!, current!);
    proposeMutation.mutate({
      before,
      after,
      reason: reason.trim(),
      supportingDocuments: files.map((f) => ({
        id: f.id,
        lineageId: f.id,
        unitId: unit!.id,
        documentType: "supporting-document" as const,
        title: f.name,
        fileName: f.name,
        fileSize: f.size,
        version: 1,
        uploadedBy: identity.label,
        uploadedAt: new Date().toISOString(),
        downloads: [],
      })),
    });
  }

  const historySteps: TimelineStep[] = (history ?? []).map((request) => {
    const latest = request.history.at(-1);
    return {
      id: request.id,
      title: `${STATUS_LABEL[request.status]} — ${request.reason}`,
      description: latest ? `${latest.actor}${latest.remarks ? ` — ${latest.remarks}` : ""}` : undefined,
      timestamp: format(new Date(request.requestedAt), "d MMM yyyy, h:mm a"),
      status: "complete",
    };
  });

  return (
    <PageContainer>
      <PageHeader
        title={`Propose Change — ${unit.unitNo}`}
        description="Propose a change to this published unit's details or pricing, with before/after review — F04-005."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="..">
              <ArrowLeft />
              Back to Unit Register
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Unit Details &amp; Pricing</CardTitle>
          <CardDescription>Edit any field below — only changed fields are proposed.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Property Type</label>
            <Select value={current.type} onValueChange={(v) => setField("type", v as FormState["type"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PROPERTY_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">BHK</label>
            <Select value={current.bhk} onValueChange={(v) => setField("bhk", v as FormState["bhk"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {BHK_OPTIONS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Carpet Area (sq.ft.)</label>
            <Input type="number" value={current.carpetArea} onChange={(e) => setField("carpetArea", Number(e.target.value))} />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Built-up Area (sq.ft.)</label>
            <Input type="number" value={current.builtUpArea} onChange={(e) => setField("builtUpArea", Number(e.target.value))} />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Facing</label>
            <Input value={current.facing} onChange={(e) => setField("facing", e.target.value)} placeholder="e.g. East" />
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Construction Status</label>
            <Select value={current.constructionStatus} onValueChange={(v) => setField("constructionStatus", v as FormState["constructionStatus"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CONSTRUCTION_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium">Parking</label>
            <Select value={current.parking} onValueChange={(v) => setField("parking", v as FormState["parking"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {PARKING_OPTIONS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2 sm:col-span-2">
            <label className="text-sm font-medium">Amenities (comma-separated)</label>
            <Input value={current.amenities} onChange={(e) => setField("amenities", e.target.value)} />
          </div>
          {PRICING_FIELDS.map((key) => (
            <div key={key} className="flex flex-col gap-2">
              <label className="text-sm font-medium">{FIELD_LABEL[key]}</label>
              <Input type="number" value={current[key]} onChange={(e) => setField(key, Number(e.target.value))} />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Before / After</CardTitle>
          <CardDescription>{changed.length === 0 ? "No fields changed yet." : `${changed.length} field(s) changed.`}</CardDescription>
        </CardHeader>
        {changed.length > 0 ? (
          <CardContent className="flex flex-col gap-2">
            {changed.map((key) => (
              <div key={key} className="grid grid-cols-3 gap-2 border-b border-border pb-2 text-sm last:border-0">
                <span className="font-medium">{FIELD_LABEL[key]}</span>
                <span className="text-muted-foreground line-through">{formatFieldValue(key, original[key])}</span>
                <span className="font-medium">{formatFieldValue(key, current[key])}</span>
              </div>
            ))}
          </CardContent>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Reason &amp; Supporting Documents</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for this change (required)…"
            rows={3}
          />
          <FileUpload files={files} onChange={setFiles} />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button disabled={!canSubmit} onClick={onSubmit}>
          Submit Change Request
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Request History</CardTitle>
          <CardDescription>Prior requests raised against this unit, most recent first.</CardDescription>
        </CardHeader>
        <CardContent>
          {historySteps.length > 0 ? <Timeline steps={historySteps} /> : <p className="text-sm text-muted-foreground">No change requests yet for this unit.</p>}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `cd bda-hms-frontend && npx tsc -b --noEmit`
Expected: no errors. If `UnitDocument`'s `documentType` union rejects `"supporting-document"`, check `src/domain/types.ts`'s `UnitDocumentType` — it already includes `"supporting-document"` per Task 1's context (confirmed during design); if a mismatch shows up, fix the literal to match the actual union.

- [ ] **Step 3: Commit**

```bash
git add bda-hms-frontend/src/modules/04-flats-villas-inventory-status/screens/UnitChangeRequest.tsx
git commit -m "Add UnitChangeRequest screen for F04-005"
```

---

### Task 4: Route registration

**Files:**
- Modify: `bda-hms-frontend/src/modules/04-flats-villas-inventory-status/routes.tsx`

**Interfaces:**
- Consumes: `UnitChangeRequest` (Task 3).

- [ ] **Step 1: Add the import and route**

```tsx
import type { RouteObject } from "react-router-dom";
import { UnitRegister } from "./screens/UnitRegister";
import { UnitCreateEdit } from "./screens/UnitCreateEdit";
import { UnitStatusDashboard } from "./screens/UnitStatusDashboard";
import { UnitChangeRequest } from "./screens/UnitChangeRequest";
import { Placeholder } from "./screens/Placeholder";

export const moduleRoutes: RouteObject[] = [
  { index: true, element: <UnitRegister /> },
  { path: "new", element: <UnitCreateEdit /> },
  { path: ":unitId/edit", element: <UnitCreateEdit /> },
  { path: ":unitId/change-request", element: <UnitChangeRequest /> },
  { path: "status", element: <UnitStatusDashboard /> },
  { path: "*", element: <Placeholder /> },
];
```

- [ ] **Step 2: Type-check**

Run: `cd bda-hms-frontend && npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add bda-hms-frontend/src/modules/04-flats-villas-inventory-status/routes.tsx
git commit -m "Register :unitId/change-request route for F04-005"
```

---

### Task 5: Unit Register "Propose Change" entry point

**Files:**
- Modify: `bda-hms-frontend/src/modules/04-flats-villas-inventory-status/screens/UnitRegister.tsx`

**Interfaces:**
- Consumes: nothing new — uses the existing `projectById` map and `units` list already in this component.

- [ ] **Step 1: Add the import, Actions column header, and per-row link**

Add to the import block:

```tsx
import { Link } from "react-router-dom";
```

Add a new `<TableHead>` after the existing `Construction Status` header:

```tsx
<TableHead className="text-right">Actions</TableHead>
```

Add a new `<TableCell>` at the end of each row (after the `constructionStatus` badge cell), inside the existing `units.map((unit) => ( <TableRow key={unit.id}> ... </TableRow> ))`:

```tsx
<TableCell className="text-right">
  {projectById.get(unit.projectId)?.status === "published" ? (
    <Button asChild variant="ghost" size="sm">
      <Link to={`${unit.id}/change-request`}>Propose Change</Link>
    </Button>
  ) : null}
</TableCell>
```

Add `Button` to the existing shadcn import block:

```tsx
import { Button } from "@/shared/components/ui/button";
```

- [ ] **Step 2: Type-check**

Run: `cd bda-hms-frontend && npx tsc -b --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add bda-hms-frontend/src/modules/04-flats-villas-inventory-status/screens/UnitRegister.tsx
git commit -m "Add Propose Change row action to Unit Register for F04-005"
```

---

### Task 6: Manual verification

**Files:** none (verification only).

- [ ] **Step 1: Start the dev server**

Run: `cd bda-hms-frontend && npm run dev`

- [ ] **Step 2: Click through the flow**

As an identity with module 04 badge `"F"` (Super Admin or Engineering Officer): open Unit Register, confirm "Propose Change" appears only for units under a published project, click it, edit a couple of fields (e.g. facing, base price), confirm the Before/After panel updates live, confirm Submit is disabled until a reason is entered, submit, confirm the toast and redirect back to Unit Register, then revisit the same unit's change-request screen and confirm the new request shows in "Change Request History".

- [ ] **Step 3: Full build**

Run: `cd bda-hms-frontend && npm run build`
Expected: succeeds (`tsc -b && vite build`).
