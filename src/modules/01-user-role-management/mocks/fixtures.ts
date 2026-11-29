/**
 * Fixtures — one array per entity, seeded from F01-001/003.
 * docs/04-MOCK-DATA-STRATEGY.md §2 (authored as typed .ts, not raw .json,
 * for compile-time safety — same "pure data, no logic" principle).
 */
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

export const PERSONS: Person[] = [
  { id: "PER-0001", name: "Anitha Rao", employeeRef: "BDA-EMP-1042", mobile: "9800000001", email: "anitha.rao@bda.gov.in", status: "active" },
  { id: "PER-0002", name: "Suresh Kumar", employeeRef: "BDA-EMP-1077", mobile: "9800000002", email: "suresh.kumar@bda.gov.in", status: "active" },
  { id: "PER-0003", name: "Deepa Nair", employeeRef: "BDA-EMP-1103", mobile: "9800000003", email: "deepa.nair@bda.gov.in", status: "active" },
  { id: "PER-0004", name: "Mohammed Aslam", employeeRef: "BDA-EMP-1120", mobile: "9800000004", email: "mohammed.aslam@bda.gov.in", status: "active" },
];

export const ROLES: Role[] = [
  { id: "ROLE-0001", name: "Super Administrator", permissions: [{ moduleId: "01", badge: "F" }, { moduleId: "02", badge: "F" }], status: "active" },
  { id: "ROLE-0002", name: "Engineering Officer", permissions: [{ moduleId: "03", badge: "F" }, { moduleId: "04", badge: "F" }], status: "active" },
  { id: "ROLE-0003", name: "Housing/Estate Officer", permissions: [{ moduleId: "05", badge: "F" }, { moduleId: "06", badge: "C" }], status: "active" },
  { id: "ROLE-0004", name: "Accounts Officer", permissions: [{ moduleId: "08", badge: "F" }], status: "active" },
  { id: "ROLE-0005", name: "Registration Officer", permissions: [{ moduleId: "09", badge: "F" }], status: "active" },
  { id: "ROLE-0006", name: "Possession Officer", permissions: [{ moduleId: "09", badge: "F" }], status: "active" },
];

export const POSTS: Post[] = [
  { id: "POST-0001", code: "SA-01", title: "Super Administrator", post: "superAdmin", orgUnit: "System Administration", roleId: "ROLE-0001", approvalLevelEligible: false, status: "active" },
  { id: "POST-0002", code: "ENG-01", title: "Engineering Officer", post: "engineeringOfficer", orgUnit: "Engineering Section", roleId: "ROLE-0002", managerPostId: "POST-0001", approvalLevelEligible: true, status: "active" },
  { id: "POST-0003", code: "HSG-01", title: "Housing/Estate Officer", post: "housingEstateOfficer", orgUnit: "Housing Section", roleId: "ROLE-0003", managerPostId: "POST-0001", approvalLevelEligible: true, status: "active" },
  { id: "POST-0004", code: "ACC-01", title: "Accounts Officer", post: "accountsOfficer", orgUnit: "Accounts Section", roleId: "ROLE-0004", managerPostId: "POST-0001", approvalLevelEligible: true, status: "active" },
  { id: "POST-0005", code: "REG-01", title: "Registration Officer", post: "registrationOfficer", orgUnit: "Registration Section", roleId: "ROLE-0005", managerPostId: "POST-0001", approvalLevelEligible: false, status: "active" },
  { id: "POST-0006", code: "POS-01", title: "Possession Officer", post: "possessionOfficer", orgUnit: "Possession Section", roleId: "ROLE-0006", managerPostId: "POST-0001", approvalLevelEligible: false, status: "active" },
];

export const PERSON_POST_MAPPINGS: PersonPostMapping[] = [
  { id: "PPM-0001", personId: "PER-0001", postId: "POST-0001", effectiveFrom: "2024-01-01T00:00:00Z", isPrimary: true },
  { id: "PPM-0002", personId: "PER-0002", postId: "POST-0002", effectiveFrom: "2024-01-01T00:00:00Z", isPrimary: true },
  { id: "PPM-0003", personId: "PER-0002", postId: "POST-0004", effectiveFrom: "2025-01-01T00:00:00Z", isPrimary: false },
  { id: "PPM-0004", personId: "PER-0003", postId: "POST-0003", effectiveFrom: "2024-06-01T00:00:00Z", isPrimary: true },
  { id: "PPM-0005", personId: "PER-0003", postId: "POST-0005", effectiveFrom: "2023-01-01T00:00:00Z", effectiveTo: "2024-05-31T00:00:00Z", isPrimary: false },
  { id: "PPM-0006", personId: "PER-0004", postId: "POST-0006", effectiveFrom: "2025-02-01T00:00:00Z", isPrimary: true },
];

/** F01-005 — one row per Citizen with an established linkage; a Citizen absent here reads as "unlinked". */
export const CREDENTIAL_LINKAGES: CredentialLinkage[] = [
  { id: "CCL-0001", citizenId: "CIT-3001", status: "linked", linkageDate: "2025-03-10T00:00:00Z" },
  { id: "CCL-0002", citizenId: "CIT-3002", status: "unlinked", linkageDate: "2025-04-18T00:00:00Z" },
  {
    id: "CCL-0003",
    citizenId: "CIT-3003",
    status: "exception",
    linkageDate: "2025-05-02T00:00:00Z",
    reason: "Duplicate mobile number on file",
  },
];

/** F01-007 — propose/approve action pairs the same Role or Post may never both perform on one case. */
export const SOD_CONFLICT_RULES: SodConflictRule[] = [
  {
    id: "SOD-0001",
    targetType: "post",
    targetId: "POST-0004",
    process: "Refund Processing",
    proposeAction: "Calculate Refund",
    approveAction: "Approve Refund",
    status: "active",
  },
  {
    id: "SOD-0002",
    targetType: "post",
    targetId: "POST-0005",
    process: "Sale Deed Registration",
    proposeAction: "Draft Sale Deed",
    approveAction: "Approve Sale Deed",
    status: "active",
  },
  {
    id: "SOD-0003",
    targetType: "role",
    targetId: "ROLE-0003",
    process: "Booking Approval",
    proposeAction: "Recommend Booking",
    approveAction: "Approve Booking",
    status: "inactive",
  },
];

/** F01-007 — blocked-action attempts and approved exceptions against the rules above. */
export const SOD_VIOLATION_EVENTS: SodViolationEvent[] = [
  {
    id: "SODV-0001",
    conflictRuleId: "SOD-0001",
    personId: "PER-0002",
    postId: "POST-0004",
    roleId: "ROLE-0004",
    process: "Refund Processing",
    action: "Approve Refund",
    conflictType: "post",
    outcome: "blocked",
    timestamp: "2026-07-21T10:15:00Z",
  },
  {
    id: "SODV-0002",
    conflictRuleId: "SOD-0002",
    personId: "PER-0003",
    postId: "POST-0005",
    roleId: "ROLE-0005",
    process: "Sale Deed Registration",
    action: "Approve Sale Deed",
    conflictType: "post",
    outcome: "exception-approved",
    timestamp: "2026-07-18T14:40:00Z",
    exceptionReason: "Sole Registration Officer on leave-cover roster; approved under dual-control review by Super Administrator",
    exceptionApprovedBy: "PER-0001",
  },
  {
    id: "SODV-0003",
    conflictRuleId: "SOD-0003",
    personId: "PER-0003",
    postId: "POST-0003",
    roleId: "ROLE-0003",
    process: "Booking Approval",
    action: "Approve Booking",
    conflictType: "role",
    outcome: "blocked",
    timestamp: "2026-07-12T09:05:00Z",
  },
  {
    id: "SODV-0004",
    conflictRuleId: "SOD-0001",
    personId: "PER-0002",
    postId: "POST-0004",
    roleId: "ROLE-0004",
    process: "Refund Processing",
    action: "Approve Refund",
    conflictType: "post",
    outcome: "blocked",
    timestamp: "2026-06-30T16:22:00Z",
  },
  {
    id: "SODV-0005",
    conflictRuleId: "SOD-0002",
    personId: "PER-0003",
    postId: "POST-0005",
    roleId: "ROLE-0005",
    process: "Sale Deed Registration",
    action: "Approve Sale Deed",
    conflictType: "post",
    outcome: "exception-approved",
    timestamp: "2026-05-22T11:50:00Z",
    exceptionReason: "Urgent registration deadline; approved by Super Administrator with post-facto audit",
    exceptionApprovedBy: "PER-0001",
  },
];

/** F01-006 — login/logout/failed-auth/timeout/post-switch/privileged-access events, newest first. */
export const ACCESS_AUDIT_EVENTS: AccessAuditEvent[] = [
  { id: "AAE-0001", personId: "PER-0001", postId: "POST-0001", roleId: "ROLE-0001", eventType: "login", outcome: "success", timestamp: "2026-07-23T04:12:00Z", sourceContext: "10.20.1.14 · Chrome / Windows" },
  { id: "AAE-0002", personId: "PER-0001", postId: "POST-0001", roleId: "ROLE-0001", eventType: "privileged-access", outcome: "success", timestamp: "2026-07-23T04:20:00Z", sourceContext: "10.20.1.14 · Chrome / Windows", detail: "Opened Role Register" },
  { id: "AAE-0003", personId: "PER-0002", postId: "POST-0002", roleId: "ROLE-0002", eventType: "login", outcome: "success", timestamp: "2026-07-22T09:03:00Z", sourceContext: "10.20.4.61 · Edge / Windows" },
  { id: "AAE-0004", personId: "PER-0002", postId: "POST-0004", roleId: "ROLE-0004", eventType: "post-switch", outcome: "success", timestamp: "2026-07-22T11:47:00Z", sourceContext: "10.20.4.61 · Edge / Windows", detail: "Switched from Engineering Officer to Accounts Officer" },
  { id: "AAE-0005", personId: "PER-0002", postId: "POST-0004", roleId: "ROLE-0004", eventType: "logout", outcome: "success", timestamp: "2026-07-22T18:30:00Z", sourceContext: "10.20.4.61 · Edge / Windows" },
  { id: "AAE-0006", personId: "PER-0003", eventType: "failed-auth", outcome: "failure", timestamp: "2026-07-20T06:55:00Z", sourceContext: "49.207.3.201 · Safari / macOS", detail: "Incorrect password" },
  { id: "AAE-0007", personId: "PER-0003", eventType: "failed-auth", outcome: "failure", timestamp: "2026-07-20T06:56:00Z", sourceContext: "49.207.3.201 · Safari / macOS", detail: "Incorrect password" },
  { id: "AAE-0008", personId: "PER-0003", postId: "POST-0003", roleId: "ROLE-0003", eventType: "login", outcome: "success", timestamp: "2026-07-20T07:01:00Z", sourceContext: "49.207.3.201 · Safari / macOS" },
  { id: "AAE-0009", personId: "PER-0003", postId: "POST-0003", roleId: "ROLE-0003", eventType: "timeout", outcome: "success", timestamp: "2026-07-20T09:32:00Z", sourceContext: "49.207.3.201 · Safari / macOS", detail: "Session idle 30+ minutes" },
  { id: "AAE-0010", personId: "PER-0004", postId: "POST-0006", roleId: "ROLE-0006", eventType: "login", outcome: "success", timestamp: "2026-07-15T05:40:00Z", sourceContext: "10.20.7.22 · Chrome / Android" },
  { id: "AAE-0011", personId: "PER-0004", postId: "POST-0006", roleId: "ROLE-0006", eventType: "privileged-access", outcome: "success", timestamp: "2026-07-15T05:52:00Z", sourceContext: "10.20.7.22 · Chrome / Android", detail: "Issued possession handover letter" },
  { id: "AAE-0012", personId: "PER-0001", postId: "POST-0001", roleId: "ROLE-0001", eventType: "login", outcome: "success", timestamp: "2026-07-10T04:05:00Z", sourceContext: "10.20.1.14 · Chrome / Windows" },
  { id: "AAE-0013", personId: "PER-0001", postId: "POST-0001", roleId: "ROLE-0001", eventType: "logout", outcome: "success", timestamp: "2026-07-10T13:15:00Z", sourceContext: "10.20.1.14 · Chrome / Windows" },
  { id: "AAE-0014", personId: "PER-0002", eventType: "failed-auth", outcome: "failure", timestamp: "2026-07-01T08:10:00Z", sourceContext: "103.48.6.90 · Chrome / Windows", detail: "Account locked after repeated attempts" },
  { id: "AAE-0015", personId: "PER-0002", postId: "POST-0002", roleId: "ROLE-0002", eventType: "login", outcome: "success", timestamp: "2026-07-01T08:22:00Z", sourceContext: "10.20.4.61 · Edge / Windows" },
  { id: "AAE-0016", personId: "PER-0003", postId: "POST-0003", roleId: "ROLE-0003", eventType: "login", outcome: "success", timestamp: "2026-06-18T05:00:00Z", sourceContext: "49.207.3.201 · Safari / macOS" },
  { id: "AAE-0017", personId: "PER-0004", postId: "POST-0006", roleId: "ROLE-0006", eventType: "timeout", outcome: "success", timestamp: "2026-06-05T10:47:00Z", sourceContext: "10.20.7.22 · Chrome / Android", detail: "Session idle 30+ minutes" },
  { id: "AAE-0018", personId: "PER-0001", postId: "POST-0001", roleId: "ROLE-0001", eventType: "login", outcome: "success", timestamp: "2026-04-28T04:00:00Z", sourceContext: "10.20.1.14 · Chrome / Windows" },
  { id: "AAE-0019", personId: "PER-0002", postId: "POST-0002", roleId: "ROLE-0002", eventType: "login", outcome: "success", timestamp: "2026-03-15T09:00:00Z", sourceContext: "10.20.4.61 · Edge / Windows" },
];
