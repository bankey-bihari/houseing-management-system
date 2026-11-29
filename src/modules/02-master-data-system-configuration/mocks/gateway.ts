import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { ApprovalWorkflowDefinition, MasterValue, NotificationTemplate, Project, SystemParameter, Unit } from "@/domain/types";
import {
  EVENT_TOKENS,
  SEED_APPROVAL_WORKFLOWS,
  SEED_MASTER_VALUES,
  SEED_NOTIFICATION_TEMPLATES,
  SEED_SYSTEM_PARAMETERS,
} from "./fixtures";

db.table<SystemParameter>("systemParameters").seed(SEED_SYSTEM_PARAMETERS);
db.table<MasterValue>("masterValues").seed(SEED_MASTER_VALUES);
db.table<NotificationTemplate>("notificationTemplates").seed(SEED_NOTIFICATION_TEMPLATES);
db.table<ApprovalWorkflowDefinition>("approvalWorkflows").seed(SEED_APPROVAL_WORKFLOWS);

/** F02-003 — the System Parameters Config screen and every other module read/write through this; downstream flows only consume `status: "active"` values. */
export const systemParametersGateway = {
  async list(): Promise<SystemParameter[]> {
    await delay(LATENCY.read);
    return db.table<SystemParameter>("systemParameters").list();
  },

  async get(id: string): Promise<SystemParameter | undefined> {
    await delay(LATENCY.read);
    return db.table<SystemParameter>("systemParameters").get(id);
  },

  /** F02-003 "validates it... activates it" — numeric/range checks against the parameter's own `min`/`max`, then persists. Parameter names/keys are controlled (Business Rules), so this never creates a new row, only updates value/status of an existing one. */
  async update(id: string, input: { value: number; status: SystemParameter["status"] }, actor: string): Promise<SystemParameter> {
    await delay(LATENCY.write);
    const table = db.table<SystemParameter>("systemParameters");
    const existing = table.get(id);
    if (!existing) throw new Error(`System parameter not found: ${id}`);
    if (existing.min !== undefined && input.value < existing.min) {
      throw new Error(`${existing.label} must be at least ${existing.min}${existing.unit ? ` ${existing.unit}` : ""}.`);
    }
    if (existing.max !== undefined && input.value > existing.max) {
      throw new Error(`${existing.label} must be at most ${existing.max}${existing.unit ? ` ${existing.unit}` : ""}.`);
    }
    return table.update(id, { value: input.value, status: input.status, updatedBy: actor, updatedAt: new Date().toISOString() });
  },
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/[\s-]/g, "");
}

/** F02-005 dependency check — maps a `charge-head` master's code to the `Unit.pricing` field it configures. Codes with no entry (e.g. a retired legacy fee) are never "in use". */
const CHARGE_HEAD_PRICING_KEY: Record<string, keyof Unit["pricing"]> = {
  "base-price": "basePrice",
  "booking-amount": "bookingAmount",
  gst: "gst",
  "registration-charges": "registrationCharge",
  "maintenance-charges": "maintenanceCharge",
  "other-charges": "otherCharges",
};

export interface DependencyCheck {
  inUse: boolean;
  detail?: string;
}

/**
 * F02-005 "reviews dependencies" — reads Module 03/04's already-seeded
 * tables directly (both are loaded at app start regardless of route, since
 * every module's routes/screens/gateways import eagerly) rather than going
 * through their gateways, since this only needs a read-only lookup, not
 * their business logic.
 */
function checkDependency(mv: MasterValue): DependencyCheck {
  const projects = db.table<Project>("projects").list();
  const units = db.table<Unit>("units").list();

  switch (mv.masterType) {
    case "layout": {
      const matches = projects.filter((p) => normalize(p.name).includes(normalize(mv.value)));
      return matches.length
        ? { inUse: true, detail: `Used by project(s): ${matches.map((p) => p.name).join(", ")}` }
        : { inUse: false };
    }
    case "property-type": {
      const matches = projects.filter((p) => p.type === mv.value);
      return matches.length ? { inUse: true, detail: `Used by ${matches.length} project(s)` } : { inUse: false };
    }
    case "bhk": {
      const norm = normalize(mv.value);
      const matches = units.filter((u) => normalize(u.propertyType).includes(norm));
      return matches.length ? { inUse: true, detail: `Used by ${matches.length} unit(s)` } : { inUse: false };
    }
    case "facing": {
      const matches = units.filter((u) => u.facing === mv.value);
      return matches.length ? { inUse: true, detail: `Used by ${matches.length} unit(s)` } : { inUse: false };
    }
    case "amenity": {
      const norm = mv.value.toLowerCase();
      const projectHits = projects.filter((p) => p.amenities.some((a) => a.toLowerCase() === norm));
      const unitHits = units.filter((u) => u.amenities.some((a) => a.toLowerCase() === norm));
      const count = projectHits.length + unitHits.length;
      return count
        ? { inUse: true, detail: `Used by ${projectHits.length} project(s) and ${unitHits.length} unit(s)` }
        : { inUse: false };
    }
    case "charge-head": {
      const key = CHARGE_HEAD_PRICING_KEY[mv.code];
      if (!key) return { inUse: false };
      const matches = units.filter((u) => (u.pricing[key] ?? 0) > 0);
      return matches.length ? { inUse: true, detail: `Applied in ${matches.length} unit(s)' pricing` } : { inUse: false };
    }
    case "document-type": {
      const projectDocs = projects.flatMap((p) => p.documents).filter((d) => d.documentType === mv.code);
      const unitDocs = units.flatMap((u) => u.documents).filter((d) => d.documentType === mv.code);
      const count = projectDocs.length + unitDocs.length;
      return count ? { inUse: true, detail: `${count} document(s) recorded with this type` } : { inUse: false };
    }
  }
}

/** F02-005 — Master Activate, Deactivate & Export: the one generic register the Phase-3 stub reuses across every master type instead of building bespoke screens per master (docs/07-BUILD-SEQUENCE.md). */
export const masterValuesGateway = {
  async list(): Promise<MasterValue[]> {
    await delay(LATENCY.read);
    return db.table<MasterValue>("masterValues").list();
  },

  /** F02-005 "review dependencies" — call before confirming a deactivate action. */
  async checkDependency(id: string): Promise<DependencyCheck> {
    await delay(LATENCY.read);
    const mv = db.table<MasterValue>("masterValues").get(id);
    if (!mv) throw new Error(`Master value not found: ${id}`);
    return checkDependency(mv);
  },

  async setStatus(id: string, status: MasterValue["status"]): Promise<MasterValue> {
    await delay(LATENCY.write);
    return db.table<MasterValue>("masterValues").update(id, { status });
  },

  /** F02-001 — create a master value. Code must be unique within its masterType. */
  async create(input: Omit<MasterValue, "id" | "status">): Promise<MasterValue> {
    await delay(LATENCY.write);
    const table = db.table<MasterValue>("masterValues");
    const dup = table
      .list()
      .some((mv) => mv.masterType === input.masterType && mv.code.toLowerCase() === input.code.toLowerCase());
    if (dup) throw new Error(`Code "${input.code}" already exists for this master type.`);
    return table.insert({ ...input, id: `MST-${input.masterType.toUpperCase()}-${crypto.randomUUID().slice(0, 8)}`, status: "active" });
  },

  /** F02-001 — update value/code/description/parent/status of an existing master value. */
  async update(id: string, input: Omit<MasterValue, "id" | "masterType">): Promise<MasterValue> {
    await delay(LATENCY.write);
    const table = db.table<MasterValue>("masterValues");
    const existing = table.get(id);
    if (!existing) throw new Error(`Master value not found: ${id}`);
    const dup = table
      .list()
      .some(
        (mv) => mv.id !== id && mv.masterType === existing.masterType && mv.code.toLowerCase() === input.code.toLowerCase(),
      );
    if (dup) throw new Error(`Code "${input.code}" already exists for this master type.`);
    return table.update(id, input);
  },
};

function newTemplateId(): string {
  return `NTP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/** Highest version per `lineageId` is the current copy — never stored, always derived (mirrors ProjectDocument's pattern in Module 03). */
export function currentVersionsOf(templates: NotificationTemplate[]): NotificationTemplate[] {
  const byLineage = new Map<string, NotificationTemplate>();
  for (const t of templates) {
    const existing = byLineage.get(t.lineageId);
    if (!existing || t.version > existing.version) byLineage.set(t.lineageId, t);
  }
  return [...byLineage.values()];
}

export interface TemplateValidation {
  valid: boolean;
  errors: string[];
}

/** F02-003 "mandatory placeholders" — flags body/subject placeholders outside the event's allow-listed set, unbalanced {{ }} pairs, and a missing subject on email/portal channels. */
function validateTemplate(t: NotificationTemplate): TemplateValidation {
  const errors: string[] = [];
  const allowed = new Set(EVENT_TOKENS[t.event]);
  const text = `${t.subject ?? ""} ${t.body}`;

  const openCount = (text.match(/\{\{/g) ?? []).length;
  const closeCount = (text.match(/\}\}/g) ?? []).length;
  if (openCount !== closeCount) errors.push("Unbalanced {{ }} placeholder braces.");

  const tokens = [...text.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map((m) => m[1]);
  const unknown = [...new Set(tokens.filter((tok) => !allowed.has(tok)))];
  if (unknown.length) errors.push(`Unknown placeholder(s) for ${t.event}: ${unknown.join(", ")}.`);

  if (!t.body.trim()) errors.push("Body is required.");
  if ((t.channel === "email" || t.channel === "portal") && !t.subject?.trim()) {
    errors.push(`Subject is required for ${t.channel} templates.`);
  }

  return { valid: errors.length === 0, errors };
}

/** F02-003 — SMS/email/portal notification template maintenance: draft → validate → activate, with per-channel+event version history. */
export const notificationTemplatesGateway = {
  async list(): Promise<NotificationTemplate[]> {
    await delay(LATENCY.read);
    return db.table<NotificationTemplate>("notificationTemplates").list();
  },

  /** F02-003 — version 1 of a new channel+event lineage, always starts as a draft. */
  async createDraft(
    input: {
      channel: NotificationTemplate["channel"];
      event: NotificationTemplate["event"];
      subject?: string;
      body: string;
    },
    actor: string,
  ): Promise<NotificationTemplate> {
    await delay(LATENCY.write);
    const id = newTemplateId();
    return db.table<NotificationTemplate>("notificationTemplates").insert({
      id,
      lineageId: id,
      version: 1,
      channel: input.channel,
      event: input.event,
      subject: input.subject,
      body: input.body,
      status: "draft",
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    });
  },

  /** F02-003 — edits a draft in place; throws if the row isn't a draft (edit an active/inactive row via `newVersion` instead). */
  async saveDraft(id: string, input: { subject?: string; body: string }, actor: string): Promise<NotificationTemplate> {
    await delay(LATENCY.write);
    const table = db.table<NotificationTemplate>("notificationTemplates");
    const existing = table.get(id);
    if (!existing) throw new Error(`Template not found: ${id}`);
    if (existing.status !== "draft") throw new Error("Only a draft template can be edited in place.");
    return table.update(id, {
      subject: input.subject,
      body: input.body,
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    });
  },

  /** F02-003 version history — clones the current copy of a lineage into a new draft version+1. */
  async newVersion(lineageId: string, actor: string): Promise<NotificationTemplate> {
    await delay(LATENCY.write);
    const table = db.table<NotificationTemplate>("notificationTemplates");
    const current = currentVersionsOf(table.list()).find((t) => t.lineageId === lineageId);
    if (!current) throw new Error(`Template lineage not found: ${lineageId}`);
    const id = newTemplateId();
    return table.insert({
      ...current,
      id,
      version: current.version + 1,
      status: "draft",
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    });
  },

  /** F02-003 "validates it" — pure check, run before Activate is enabled. */
  async validate(id: string): Promise<TemplateValidation> {
    await delay(LATENCY.read);
    const t = db.table<NotificationTemplate>("notificationTemplates").get(id);
    if (!t) throw new Error(`Template not found: ${id}`);
    return validateTemplate(t);
  },

  /**
   * F02-003 "activates it" — must be a valid draft. Supersedes any other
   * template sharing this row's channel+event that's currently active
   * (F02-003 "unique active template per event/channel"), regardless of
   * lineage.
   */
  async activate(id: string, actor: string): Promise<NotificationTemplate> {
    await delay(LATENCY.write);
    const table = db.table<NotificationTemplate>("notificationTemplates");
    const target = table.get(id);
    if (!target) throw new Error(`Template not found: ${id}`);
    if (target.status !== "draft") throw new Error("Only a draft template can be activated.");
    const { valid, errors } = validateTemplate(target);
    if (!valid) throw new Error(errors.join(" "));

    for (const other of table.list()) {
      if (other.id !== id && other.channel === target.channel && other.event === target.event && other.status === "active") {
        table.update(other.id, { status: "inactive" });
      }
    }
    return table.update(id, { status: "active", updatedBy: actor, updatedAt: new Date().toISOString() });
  },

  /** F02-003 — retires an active template with no replacement queued. */
  async deactivate(id: string, actor: string): Promise<NotificationTemplate> {
    await delay(LATENCY.write);
    const table = db.table<NotificationTemplate>("notificationTemplates");
    const existing = table.get(id);
    if (!existing) throw new Error(`Template not found: ${id}`);
    if (existing.status !== "active") throw new Error("Only an active template can be deactivated.");
    return table.update(id, { status: "inactive", updatedBy: actor, updatedAt: new Date().toISOString() });
  },
};

function newWorkflowId(): string {
  return `AWF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/** F02-004 Validations: "Process and level required; active Posts only; no duplicate sequence; action set required." Sequence duplication is impossible by construction (level number = array position), so only the other three are checked here. */
function validateWorkflow(def: Pick<ApprovalWorkflowDefinition, "levels" | "actions">): string[] {
  const errors: string[] = [];
  if (def.levels.length === 0) errors.push("At least one approval level is required.");
  def.levels.forEach((lvl) => {
    if (lvl.postIds.length === 0) errors.push(`Level ${lvl.level} needs at least one eligible Post mapped.`);
  });
  if (def.actions.length === 0) errors.push("At least one allowed action is required.");
  return errors;
}

/** F02-004 — Approval Workflow Configuration: process type, ordered levels with Post mappings, a shared action set, draft → activate. */
export const approvalWorkflowsGateway = {
  async list(): Promise<ApprovalWorkflowDefinition[]> {
    await delay(LATENCY.read);
    return db.table<ApprovalWorkflowDefinition>("approvalWorkflows").list();
  },

  async get(id: string): Promise<ApprovalWorkflowDefinition | undefined> {
    await delay(LATENCY.read);
    return db.table<ApprovalWorkflowDefinition>("approvalWorkflows").get(id);
  },

  /** F02-004 — always starts as a draft; validated again (independently) at `activate`. */
  async create(
    input: Pick<ApprovalWorkflowDefinition, "processType" | "levels" | "actions">,
    actor: string,
  ): Promise<ApprovalWorkflowDefinition> {
    await delay(LATENCY.write);
    const errors = validateWorkflow(input);
    if (errors.length) throw new Error(errors.join(" "));
    return db.table<ApprovalWorkflowDefinition>("approvalWorkflows").insert({
      id: newWorkflowId(),
      processType: input.processType,
      levels: input.levels,
      actions: input.actions,
      status: "draft",
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    });
  },

  /**
   * F02-004 "activates it" — must be a valid draft. Business Rule "only one
   * active definition per process type": supersedes any other row sharing
   * this row's `processType` that's currently active.
   */
  async activate(id: string, actor: string): Promise<ApprovalWorkflowDefinition> {
    await delay(LATENCY.write);
    const table = db.table<ApprovalWorkflowDefinition>("approvalWorkflows");
    const target = table.get(id);
    if (!target) throw new Error(`Workflow definition not found: ${id}`);
    if (target.status !== "draft") throw new Error("Only a draft definition can be activated.");
    const errors = validateWorkflow(target);
    if (errors.length) throw new Error(errors.join(" "));

    for (const other of table.list()) {
      if (other.id !== id && other.processType === target.processType && other.status === "active") {
        table.update(other.id, { status: "inactive" });
      }
    }
    return table.update(id, { status: "active", updatedBy: actor, updatedAt: new Date().toISOString() });
  },
};
