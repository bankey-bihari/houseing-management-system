import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Mail, MessageSquare, ShieldOff } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import type { NotificationDeliveryStatus } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
import { notificationDeliveryGateway } from "../mocks/gateway";

type BadgeVariant = "outline" | "approve" | "view" | "destructive";
const STATUS_LABEL: Record<NotificationDeliveryStatus, string> = {
  queued: "Queued",
  sent: "Sent",
  delivered: "Delivered",
  failed: "Failed",
};
const STATUS_BADGE: Record<NotificationDeliveryStatus, BadgeVariant> = {
  queued: "outline",
  sent: "approve",
  delivered: "view",
  failed: "destructive",
};

function formatTimestamp(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type DispatchChannel = "sms" | "email";
const CHANNEL_TABS: { value: DispatchChannel; label: string; icon: typeof MessageSquare }[] = [
  { value: "sms", label: "SMS", icon: MessageSquare },
  { value: "email", label: "Email", icon: Mail },
];

/**
 * F12-002/F12-003 — SMS/Email Dispatch Service status view. Both features
 * share the same queued → sent → delivered/failed workflow and "provider
 * reference" output, so this reuses DeliveryLog's (F12-006) table shape —
 * one channel-scoped tab per dispatch service instead of a single combined
 * list, with the provider reference each spec calls out that DeliveryLog
 * itself doesn't surface. Read-only — retry stays DeliveryLog's action.
 */
export function DispatchLog() {
  const badge = usePermission("12");
  const [channel, setChannel] = useState<DispatchChannel>("sms");

  const { data: events, isLoading } = useQuery({
    queryKey: ["notificationDeliveryEvents"],
    queryFn: notificationDeliveryGateway.list,
  });

  const rowsByChannel = useMemo(() => {
    const sorted = [...(events ?? [])].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    return {
      sms: sorted.filter((e) => e.channel === "sms"),
      email: sorted.filter((e) => e.channel === "email"),
    };
  }, [events]);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No notification service access"
          description="The dispatch log is only available to Super Administrator, authorized support officers, and Auditor."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Dispatch Log"
        description="Channel dispatch outcomes and provider reference — F12-002 (SMS) / F12-003 (Email)."
      />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <Tabs value={channel} onValueChange={(v) => setChannel(v as DispatchChannel)}>
          <TabsList>
            {CHANNEL_TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5">
                <tab.icon className="size-4" />
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {CHANNEL_TABS.map((tab) => {
            const rows = rowsByChannel[tab.value];
            return (
              <TabsContent key={tab.value} value={tab.value} className="flex flex-col gap-4">
                {rows.length === 0 ? (
                  <EmptyState
                    icon={tab.icon}
                    title={`No ${tab.label} dispatches`}
                    description={`No ${tab.label} dispatch attempts have been logged yet.`}
                  />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead>Recipient</TableHead>
                        <TableHead>Template</TableHead>
                        <TableHead>Provider Ref</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((event) => (
                        <TableRow key={event.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatTimestamp(event.timestamp)}
                          </TableCell>
                          <TableCell>{event.sourceModule}</TableCell>
                          <TableCell className="font-medium">{event.recipientRef}</TableCell>
                          <TableCell className="text-muted-foreground">{event.templateRef}</TableCell>
                          <TableCell className="text-muted-foreground">{event.providerRef ?? "—"}</TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1">
                              <Badge variant={STATUS_BADGE[event.status]}>{STATUS_LABEL[event.status]}</Badge>
                              {event.status === "failed" && event.exceptionReason ? (
                                <span className="max-w-xs text-xs text-destructive">{event.exceptionReason}</span>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </TabsContent>
            );
          })}
        </Tabs>
      )}
    </PageContainer>
  );
}
