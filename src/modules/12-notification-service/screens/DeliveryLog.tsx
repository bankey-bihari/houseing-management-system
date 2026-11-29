import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BellOff, History, RotateCw } from "lucide-react";

import { useCanAct, usePermission } from "@/auth/usePermission";
import type { NotificationDeliveryChannel, NotificationDeliveryStatus } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { notificationDeliveryGateway } from "../mocks/gateway";

const CHANNEL_LABEL: Record<NotificationDeliveryChannel, string> = {
  sms: "SMS",
  email: "Email",
  "in-app": "In-App",
};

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

/**
 * F12-006 — Notification Delivery Logging. Read-only delivery-log viewer
 * across SMS/email/in-app dispatch; dispatch logic itself (F12-001–F12-005)
 * is mockApi plumbing and is never rendered here. Retry is the one write
 * action, and only ever re-runs a previously "failed" attempt.
 */
export function DeliveryLog() {
  const badge = usePermission("12");
  const canRetry = useCanAct("12", ["F"]);
  const queryClient = useQueryClient();

  const [sourceFilter, setSourceFilter] = useState("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: events, isLoading } = useQuery({
    queryKey: ["notificationDeliveryEvents"],
    queryFn: notificationDeliveryGateway.list,
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => notificationDeliveryGateway.retry(id),
    onSuccess: (event) => {
      queryClient.invalidateQueries({ queryKey: ["notificationDeliveryEvents"] });
      toast.success(`Retry queued for ${event.id}`);
    },
    onError: () => toast.error("Could not retry this delivery"),
  });

  const sourceOptions = useMemo(() => {
    const sources = new Set((events ?? []).map((e) => e.sourceModule));
    return [{ value: "all", label: "All sources" }, ...[...sources].sort().map((s) => ({ value: s, label: s }))];
  }, [events]);

  const filtered = useMemo(
    () =>
      (events ?? []).filter(
        (e) =>
          (sourceFilter === "all" || e.sourceModule === sourceFilter) &&
          (channelFilter === "all" || e.channel === channelFilter) &&
          (statusFilter === "all" || e.status === statusFilter),
      ),
    [events, sourceFilter, channelFilter, statusFilter],
  );

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={BellOff}
          title="No notification service access"
          description="The delivery log is only available to Super Administrator, authorized support officers, and Auditor."
        />
      </PageContainer>
    );
  }

  const filters: FilterDef[] = [
    { id: "source", label: "Source", value: sourceFilter, onChange: setSourceFilter, options: sourceOptions },
    {
      id: "channel",
      label: "Channel",
      value: channelFilter,
      onChange: setChannelFilter,
      options: [
        { value: "all", label: "All channels" },
        { value: "sms", label: "SMS" },
        { value: "email", label: "Email" },
        { value: "in-app", label: "In-App" },
      ],
    },
    {
      id: "status",
      label: "Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { value: "all", label: "All statuses" },
        { value: "queued", label: "Queued" },
        { value: "sent", label: "Sent" },
        { value: "delivered", label: "Delivered" },
        { value: "failed", label: "Failed" },
      ],
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title="Delivery Log"
        description="Read-only cross-channel notification delivery history — F12-006. Dispatch itself runs invisibly from each source module."
      />

      <FilterBar
        filters={filters}
        onClearAll={() => {
          setSourceFilter("all");
          setChannelFilter("all");
          setStatusFilter("all");
        }}
      />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No delivery events found"
          description="No notification delivery events match the selected filters."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Source</TableHead>
              <TableHead>Channel</TableHead>
              <TableHead>Recipient</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Status</TableHead>
              {canRetry ? <TableHead>Action</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {formatTimestamp(event.timestamp)}
                </TableCell>
                <TableCell>{event.sourceModule}</TableCell>
                <TableCell>{CHANNEL_LABEL[event.channel]}</TableCell>
                <TableCell className="font-medium">{event.recipientRef}</TableCell>
                <TableCell className="text-muted-foreground">{event.templateRef}</TableCell>
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <Badge variant={STATUS_BADGE[event.status]}>{STATUS_LABEL[event.status]}</Badge>
                    {event.status === "failed" && event.exceptionReason ? (
                      <span className="max-w-xs text-xs text-destructive">{event.exceptionReason}</span>
                    ) : null}
                  </div>
                </TableCell>
                {canRetry ? (
                  <TableCell>
                    {event.status === "failed" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retryMutation.mutate(event.id)}
                        disabled={retryMutation.isPending}
                      >
                        <RotateCw className="size-3.5" />
                        Retry
                      </Button>
                    ) : null}
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
