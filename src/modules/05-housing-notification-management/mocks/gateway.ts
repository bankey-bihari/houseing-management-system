import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { Notification, NotificationChangeAction, NotificationChangeRequest, NotificationRevisedContent } from "@/domain/types";
import { NOTIFICATIONS } from "./fixtures";

db.table<Notification>("notifications").seed(NOTIFICATIONS);

function newNotificationId(): string {
  return `NOTIF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newHistoryId(): string {
  return `NOTIFH-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function newChangeId(): string {
  return `NOTIFC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function getNotificationOrThrow(id: string): Notification {
  const notification = db.table<Notification>("notifications").get(id);
  if (!notification) throw new Error(`Notification not found: ${id}`);
  return notification;
}

export const notificationsGateway = {
  async list(): Promise<Notification[]> {
    await delay(LATENCY.read);
    return db.table<Notification>("notifications").list();
  },
  /** F05-003 — citizen-visibility feed; only "published" notifications within their booking window are citizen-visible. */
  async listPublished(): Promise<Notification[]> {
    await delay(LATENCY.read);
    return db.table<Notification>("notifications").list().filter((n) => n.status === "published");
  },
  async listByProject(projectId: string): Promise<Notification[]> {
    await delay(LATENCY.read);
    return db.table<Notification>("notifications").list().filter((n) => n.projectId === projectId);
  },
  async get(id: string): Promise<Notification | undefined> {
    await delay(LATENCY.read);
    return db.table<Notification>("notifications").get(id);
  },

  /** F05-001 — new notifications always start life as a draft with an empty workflow trail. */
  async create(
    input: Omit<Notification, "id" | "status" | "history" | "changeHistory" | "createdAt" | "updatedAt">,
  ): Promise<Notification> {
    await delay(LATENCY.write);
    const now = new Date().toISOString();
    return db.table<Notification>("notifications").insert({
      id: newNotificationId(),
      ...input,
      status: "draft",
      history: [],
      changeHistory: [],
      createdAt: now,
      updatedAt: now,
    });
  },
  /** F05-001 — content-only patch; workflow state moves through submit/publish/withdraw below. */
  async update(
    id: string,
    patch: Partial<
      Pick<
        Notification,
        | "unitIds"
        | "title"
        | "bookingWindow"
        | "priceSummary"
        | "bookingAmount"
        | "requiredDocuments"
        | "paymentSchedule"
        | "cancellationRefundPolicy"
        | "termsAndConditions"
      >
    >,
  ): Promise<Notification> {
    await delay(LATENCY.write);
    const notification = getNotificationOrThrow(id);
    if (notification.status !== "draft") throw new Error("Only a draft notification can be edited.");
    return db.table<Notification>("notifications").update(id, { ...patch, updatedAt: new Date().toISOString() });
  },

  /** F05-001 — officer submits a draft notification for configured approval. */
  async submit(id: string, actor: string): Promise<Notification> {
    await delay(LATENCY.write);
    const notification = getNotificationOrThrow(id);
    if (notification.status !== "draft") throw new Error("Only a draft notification can be submitted.");
    const at = new Date().toISOString();
    return db.table<Notification>("notifications").update(id, {
      status: "submitted",
      updatedAt: at,
      history: [...notification.history, { id: newHistoryId(), action: "Submitted for approval", actor, at }],
    });
  },

  /** F05-001 — publishes an approved notification, opening F05-003's citizen visibility within the booking window. */
  async publish(id: string, actor: string, remarks?: string): Promise<Notification> {
    await delay(LATENCY.write);
    const notification = getNotificationOrThrow(id);
    if (notification.status !== "submitted") throw new Error("Only a submitted notification can be published.");
    const at = new Date().toISOString();
    return db.table<Notification>("notifications").update(id, {
      status: "published",
      updatedAt: at,
      history: [
        ...notification.history,
        { id: newHistoryId(), action: "Published", actor, at, remarks: remarks?.trim() || undefined },
      ],
    });
  },

  /**
   * F05-002 — an officer proposes an extension (revised booking window),
   * content modification, or withdrawal against a published notification.
   * Only one change request may be pending approval at a time; the effect
   * is not applied until `decideChange` approves it — visibility/content
   * stay untouched while the proposal is under review.
   */
  async proposeChange(
    id: string,
    actor: string,
    input: {
      action: NotificationChangeAction;
      reason: string;
      revisedBookingWindow?: { opensAt: string; closesAt: string };
      revisedContent?: NotificationRevisedContent;
    },
  ): Promise<Notification> {
    await delay(LATENCY.write);
    const notification = getNotificationOrThrow(id);
    if (notification.status !== "published") {
      throw new Error("Only a published notification can be extended, modified, or withdrawn.");
    }
    if (new Date(notification.bookingWindow.closesAt) < new Date()) {
      throw new Error("Changes are not permitted after booking end.");
    }
    if (notification.changeHistory.some((c) => c.status === "pending-approval")) {
      throw new Error("A change request is already pending approval for this notification.");
    }
    if (!input.reason.trim()) throw new Error("A reason is required.");
    const at = new Date().toISOString();
    const request: NotificationChangeRequest = {
      id: newChangeId(),
      action: input.action,
      status: "pending-approval",
      reason: input.reason.trim(),
      revisedBookingWindow: input.revisedBookingWindow,
      revisedContent: input.revisedContent,
      requestedBy: actor,
      requestedAt: at,
    };
    return db.table<Notification>("notifications").update(id, {
      changeHistory: [...notification.changeHistory, request],
      updatedAt: at,
    });
  },

  /** F05-002 — configured Approver's decision; approval applies the extension/modification/withdrawal and refreshes citizen visibility. */
  async decideChange(id: string, actor: string, outcome: "approved" | "rejected", remarks?: string): Promise<Notification> {
    await delay(LATENCY.write);
    const notification = getNotificationOrThrow(id);
    const index = notification.changeHistory.findIndex((c) => c.status === "pending-approval");
    if (index === -1) throw new Error("No change request is pending approval.");
    const pending = notification.changeHistory[index];
    const at = new Date().toISOString();
    const decided: NotificationChangeRequest = {
      ...pending,
      status: outcome,
      decidedBy: actor,
      decidedAt: at,
      decisionRemarks: remarks?.trim() || undefined,
    };
    const changeHistory = notification.changeHistory.map((c, i) => (i === index ? decided : c));
    const patch: Partial<Notification> = { changeHistory, updatedAt: at };

    if (outcome === "approved") {
      if (pending.action === "withdraw") {
        patch.status = "withdrawn";
        patch.history = [...notification.history, { id: newHistoryId(), action: "Withdrawn", actor, at, remarks: pending.reason }];
      } else if (pending.action === "extend" && pending.revisedBookingWindow) {
        patch.bookingWindow = pending.revisedBookingWindow;
        patch.history = [...notification.history, { id: newHistoryId(), action: "Extended", actor, at, remarks: pending.reason }];
      } else if (pending.action === "modify" && pending.revisedContent) {
        Object.assign(patch, pending.revisedContent);
        patch.history = [...notification.history, { id: newHistoryId(), action: "Modified", actor, at, remarks: pending.reason }];
      }
    }

    return db.table<Notification>("notifications").update(id, patch);
  },
};
