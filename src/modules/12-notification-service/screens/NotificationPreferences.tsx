import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useIdentity } from "@/auth/IdentityProvider";
import type { NotificationEvent, NotificationPreference } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { notificationPreferencesGateway } from "../mocks/gateway";

type ChannelKey = keyof NotificationPreference["channels"];
const CHANNEL_COLUMNS: { key: ChannelKey; label: string }[] = [
  { key: "sms", label: "SMS" },
  { key: "email", label: "Email" },
  { key: "inApp", label: "In-App" },
];

function eventLabel(event: NotificationEvent): string {
  return event
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

/**
 * F12-001 "permitted preference controls" — per-channel opt-in for every
 * permitted event category, scoped to the acting identity (role for an
 * officer, citizenId for a citizen) the same way NotificationInbox is.
 * Toggling never disables mandatory dispatch itself (Business Rule:
 * "portal alerts do not replace mandatory SMS/email alerts") — it only
 * controls whether this owner additionally receives that channel.
 */
export function NotificationPreferences() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const isCitizen = identity.kind === "citizen";
  const ownerKind = isCitizen ? "citizen" : "role";
  const ownerId = isCitizen ? identity.citizenId! : identity.kind;

  const { data: preferences, isLoading } = useQuery({
    queryKey: ["notificationPreferences", ownerKind, ownerId],
    queryFn: () => notificationPreferencesGateway.listForOwner(ownerKind, ownerId),
  });

  const setChannelMutation = useMutation({
    mutationFn: ({ event, channel, enabled }: { event: NotificationEvent; channel: ChannelKey; enabled: boolean }) =>
      notificationPreferencesGateway.setChannel(ownerKind, ownerId, event, channel, enabled),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notificationPreferences", ownerKind, ownerId] }),
  });

  return (
    <PageContainer>
      <PageHeader
        title="Notification Preferences"
        description="Choose which channels you additionally want for each notification category — F12-001. Mandatory alerts are never suppressed."
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              {CHANNEL_COLUMNS.map((col) => (
                <TableHead key={col.key} className="text-center">
                  {col.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(preferences ?? []).map((pref) => (
              <TableRow key={pref.event}>
                <TableCell className="font-medium">{eventLabel(pref.event)}</TableCell>
                {CHANNEL_COLUMNS.map((col) => (
                  <TableCell key={col.key} className="text-center">
                    <Switch
                      checked={pref.channels[col.key]}
                      disabled={setChannelMutation.isPending}
                      onCheckedChange={(enabled) =>
                        setChannelMutation.mutate({ event: pref.event, channel: col.key, enabled })
                      }
                      aria-label={`Toggle ${col.label} for ${eventLabel(pref.event)}`}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
