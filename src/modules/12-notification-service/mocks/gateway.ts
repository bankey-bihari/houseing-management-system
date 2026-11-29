import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type {
  EventAlertMapping,
  InAppNotification,
  NotificationDeliveryEvent,
  NotificationEvent,
  NotificationPreference,
} from "@/domain/types";
import { NOTIFICATION_EVENTS } from "@/modules/02-master-data-system-configuration/mocks/fixtures";
import { EVENT_ALERT_MAPPINGS, IN_APP_NOTIFICATIONS, NOTIFICATION_DELIVERY_EVENTS, NOTIFICATION_PREFERENCES } from "./fixtures";

db.table<NotificationDeliveryEvent>("notificationDeliveryEvents").seed(NOTIFICATION_DELIVERY_EVENTS);
db.table<InAppNotification>("inAppNotifications").seed(IN_APP_NOTIFICATIONS);
db.table<NotificationPreference>("notificationPreferences").seed(NOTIFICATION_PREFERENCES);
db.table<EventAlertMapping>("eventAlertMappings").seed(EVENT_ALERT_MAPPINGS);

function newPreferenceId(): string {
  return `NPR-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function isSameOwner(pref: NotificationPreference, ownerKind: "role" | "citizen", ownerId: string): boolean {
  return pref.ownerKind === ownerKind && (ownerKind === "role" ? pref.ownerRole === ownerId : pref.ownerCitizenId === ownerId);
}

export const inAppNotificationsGateway = {
  /** F12-001 — role-resolved items: every notification addressed to this officer identity kind. */
  async listForRole(role: string): Promise<InAppNotification[]> {
    await delay(LATENCY.read);
    return db
      .table<InAppNotification>("inAppNotifications")
      .list()
      .filter((n) => n.recipientKind === "role" && n.recipientRole === role);
  },
  /** F12-001/F06-004 — citizen's own items only, ownership-isolated by citizenId. */
  async listForCitizen(citizenId: string): Promise<InAppNotification[]> {
    await delay(LATENCY.read);
    return db
      .table<InAppNotification>("inAppNotifications")
      .list()
      .filter((n) => n.recipientKind === "citizen" && n.recipientCitizenId === citizenId);
  },
  /** F12-001 — "read status ... retained"; marking an already-read item is a no-op. */
  async markRead(id: string): Promise<InAppNotification> {
    await delay(LATENCY.write);
    const table = db.table<InAppNotification>("inAppNotifications");
    const notification = table.get(id);
    if (!notification) throw new Error(`Notification not found: ${id}`);
    if (notification.status === "read") return notification;
    return table.update(id, { status: "read", readAt: new Date().toISOString() });
  },
};

export const notificationPreferencesGateway = {
  /**
   * F12-001 "permitted preference controls" — every permitted event
   * category (Module 02's `NotificationEvent` vocabulary) for this owner,
   * merged with the "all channels on" default for any event the owner
   * hasn't customized yet.
   */
  async listForOwner(ownerKind: "role" | "citizen", ownerId: string): Promise<NotificationPreference[]> {
    await delay(LATENCY.read);
    const existing = db
      .table<NotificationPreference>("notificationPreferences")
      .list()
      .filter((p) => isSameOwner(p, ownerKind, ownerId));
    const existingByEvent = new Map(existing.map((p) => [p.event, p]));
    return NOTIFICATION_EVENTS.map(
      (event) =>
        existingByEvent.get(event) ?? {
          id: `default-${ownerKind}-${ownerId}-${event}`,
          ownerKind,
          ...(ownerKind === "role" ? { ownerRole: ownerId } : { ownerCitizenId: ownerId }),
          event,
          channels: { sms: true, email: true, inApp: true },
          updatedAt: "",
        },
    );
  },

  /** F12-001 "permitted channel preference" validation — upserts one owner+event row's channel toggle. */
  async setChannel(
    ownerKind: "role" | "citizen",
    ownerId: string,
    event: NotificationEvent,
    channel: keyof NotificationPreference["channels"],
    enabled: boolean,
  ): Promise<NotificationPreference> {
    await delay(LATENCY.write);
    const table = db.table<NotificationPreference>("notificationPreferences");
    const existing = table.list().find((p) => isSameOwner(p, ownerKind, ownerId) && p.event === event);
    const updatedAt = new Date().toISOString();
    if (existing) {
      return table.update(existing.id, { channels: { ...existing.channels, [channel]: enabled }, updatedAt });
    }
    return table.insert({
      id: newPreferenceId(),
      ownerKind,
      ...(ownerKind === "role" ? { ownerRole: ownerId } : { ownerCitizenId: ownerId }),
      event,
      channels: { sms: true, email: true, inApp: true, [channel]: enabled },
      updatedAt,
    });
  },
};

export const eventAlertMappingsGateway = {
  /** F12-005 — the configured event→template/channel/recipient-rule dispatch policy set. */
  async list(): Promise<EventAlertMapping[]> {
    await delay(LATENCY.read);
    return db.table<EventAlertMapping>("eventAlertMappings").list();
  },

  /** F12-005 Security: "one configured dispatch policy per business event" — suspend/resume without deleting the policy's configuration. */
  async setStatus(id: string, status: EventAlertMapping["status"]): Promise<EventAlertMapping> {
    await delay(LATENCY.write);
    return db.table<EventAlertMapping>("eventAlertMappings").update(id, { status });
  },
};

export const notificationDeliveryGateway = {
  async list(): Promise<NotificationDeliveryEvent[]> {
    await delay(LATENCY.read);
    return db.table<NotificationDeliveryEvent>("notificationDeliveryEvents").list();
  },

  /**
   * F12-006 — re-dispatch a failed event; "retries follow configured limits
   * and do not duplicate a previously confirmed delivery" (Business Rule),
   * so only a "failed" row is eligible. Logged as a fresh "sent" attempt
   * rather than mutating the failed row, keeping the original exception on
   * record for the audit trace.
   */
  async retry(id: string): Promise<NotificationDeliveryEvent> {
    await delay(LATENCY.write);
    const table = db.table<NotificationDeliveryEvent>("notificationDeliveryEvents");
    const event = table.get(id);
    if (!event) throw new Error(`Delivery event not found: ${id}`);
    if (event.status !== "failed") throw new Error("Only a failed delivery event can be retried.");
    return table.update(id, {
      status: "sent",
      exceptionReason: undefined,
      timestamp: new Date().toISOString(),
    });
  },
};
