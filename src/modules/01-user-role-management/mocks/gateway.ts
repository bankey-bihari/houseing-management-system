import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  AccessAuditEvent,
  CredentialLinkage,
  Person,
  PersonPostMapping,
  Post,
  Role,
  SodConflictRule,
  SodViolationEvent,
} from "@/domain/types";
import {
  ACCESS_AUDIT_EVENTS,
  CREDENTIAL_LINKAGES,
  PERSON_POST_MAPPINGS,
  PERSONS,
  POSTS,
  ROLES,
  SOD_CONFLICT_RULES,
  SOD_VIOLATION_EVENTS,
} from "./fixtures";

db.table<Person>("persons").seed(PERSONS);
db.table<Post>("posts").seed(POSTS);
db.table<Role>("roles").seed(ROLES);
db.table<PersonPostMapping>("personPostMappings").seed(PERSON_POST_MAPPINGS);
db.table<CredentialLinkage>("credentialLinkages").seed(CREDENTIAL_LINKAGES);
db.table<AccessAuditEvent>("accessAuditEvents").seed(ACCESS_AUDIT_EVENTS);
db.table<SodConflictRule>("sodConflictRules").seed(SOD_CONFLICT_RULES);
db.table<SodViolationEvent>("sodViolationEvents").seed(SOD_VIOLATION_EVENTS);

function newPersonId(): string {
  return `PER-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newPostId(): string {
  return `POST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newRoleId(): string {
  return `ROLE-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newLinkageId(): string {
  return `CCL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newSodRuleId(): string {
  return `SOD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newMappingId(): string {
  return `PPM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export const personsGateway = {
  async list(): Promise<Person[]> {
    await delay(LATENCY.read);
    return db.table<Person>("persons").list();
  },

  async get(id: string): Promise<Person | undefined> {
    await delay(LATENCY.read);
    return db.table<Person>("persons").get(id);
  },

  async create(input: Omit<Person, "id">): Promise<Person> {
    await delay(LATENCY.write);
    return db.table<Person>("persons").insert({ id: newPersonId(), ...input });
  },

  async update(id: string, patch: Partial<Person>): Promise<Person> {
    await delay(LATENCY.write);
    return db.table<Person>("persons").update(id, patch);
  },
};

export const postsGateway = {
  async list(): Promise<Post[]> {
    await delay(LATENCY.read);
    return db.table<Post>("posts").list();
  },

  async get(id: string): Promise<Post | undefined> {
    await delay(LATENCY.read);
    return db.table<Post>("posts").get(id);
  },

  async create(input: Omit<Post, "id">): Promise<Post> {
    await delay(LATENCY.write);
    return db.table<Post>("posts").insert({ id: newPostId(), ...input });
  },

  async update(id: string, patch: Partial<Post>): Promise<Post> {
    await delay(LATENCY.write);
    return db.table<Post>("posts").update(id, patch);
  },
};

export const rolesGateway = {
  async list(): Promise<Role[]> {
    await delay(LATENCY.read);
    return db.table<Role>("roles").list();
  },

  async get(id: string): Promise<Role | undefined> {
    await delay(LATENCY.read);
    return db.table<Role>("roles").get(id);
  },

  async create(input: Omit<Role, "id">): Promise<Role> {
    await delay(LATENCY.write);
    return db.table<Role>("roles").insert({ id: newRoleId(), ...input });
  },

  async update(id: string, patch: Partial<Role>): Promise<Role> {
    await delay(LATENCY.write);
    return db.table<Role>("roles").update(id, patch);
  },
};

export const personPostMappingGateway = {
  async list(): Promise<PersonPostMapping[]> {
    await delay(LATENCY.read);
    return db.table<PersonPostMapping>("personPostMappings").list();
  },

  async listByPerson(personId: string): Promise<PersonPostMapping[]> {
    await delay(LATENCY.read);
    return db.table<PersonPostMapping>("personPostMappings").list().filter((m) => m.personId === personId);
  },

  async create(input: Omit<PersonPostMapping, "id">): Promise<PersonPostMapping> {
    await delay(LATENCY.write);
    return db.table<PersonPostMapping>("personPostMappings").insert({ id: newMappingId(), ...input });
  },

  async update(id: string, patch: Partial<PersonPostMapping>): Promise<PersonPostMapping> {
    await delay(LATENCY.write);
    return db.table<PersonPostMapping>("personPostMappings").update(id, patch);
  },
};

export const credentialLinkageGateway = {
  async list(): Promise<CredentialLinkage[]> {
    await delay(LATENCY.read);
    return db.table<CredentialLinkage>("credentialLinkages").list();
  },

  async link(citizenId: string): Promise<CredentialLinkage> {
    await delay(LATENCY.write);
    const table = db.table<CredentialLinkage>("credentialLinkages");
    const existing = table.list().find((linkage) => linkage.citizenId === citizenId);
    const linkageDate = new Date().toISOString();
    if (existing) return table.update(existing.id, { status: "linked", linkageDate, reason: undefined });
    return table.insert({ id: newLinkageId(), citizenId, status: "linked", linkageDate });
  },

  async unlink(id: string, reason?: string): Promise<CredentialLinkage> {
    await delay(LATENCY.write);
    return db.table<CredentialLinkage>("credentialLinkages").update(id, {
      status: "unlinked",
      linkageDate: new Date().toISOString(),
      reason,
    });
  },
};

/** F01-006 — read-only by design; audit records are never created or edited through the UI. */
export const accessAuditGateway = {
  async list(): Promise<AccessAuditEvent[]> {
    await delay(LATENCY.report);
    return db
      .table<AccessAuditEvent>("accessAuditEvents")
      .list()
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },
};

/** F01-007 — SoD conflict-rule policy register (Role/Post/action-pair CRUD). */
export const sodConflictRuleGateway = {
  async list(): Promise<SodConflictRule[]> {
    await delay(LATENCY.read);
    return db.table<SodConflictRule>("sodConflictRules").list();
  },

  async create(input: Omit<SodConflictRule, "id">): Promise<SodConflictRule> {
    await delay(LATENCY.write);
    return db.table<SodConflictRule>("sodConflictRules").insert({ id: newSodRuleId(), ...input });
  },

  async update(id: string, patch: Partial<SodConflictRule>): Promise<SodConflictRule> {
    await delay(LATENCY.write);
    return db.table<SodConflictRule>("sodConflictRules").update(id, patch);
  },

  async remove(id: string): Promise<void> {
    await delay(LATENCY.write);
    db.table<SodConflictRule>("sodConflictRules").remove(id);
  },
};

/** F01-007 — read-only by design; blocked-action/exception evidence is never edited through the UI. */
export const sodViolationGateway = {
  async list(): Promise<SodViolationEvent[]> {
    await delay(LATENCY.report);
    return db
      .table<SodViolationEvent>("sodViolationEvents")
      .list()
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },
};
