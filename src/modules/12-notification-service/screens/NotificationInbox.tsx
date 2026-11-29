import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Inbox } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Card, CardContent } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import { inAppNotificationsGateway } from "../mocks/gateway";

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
 * F12-001 — In-app & Portal Notification Framework: the persistent
 * notification centre itself. This is a cross-cutting personal inbox, not
 * one of Module 12's own admin screens (DeliveryLog/F12-006), so it isn't
 * gated by the Module 12 permission badge — every identity's own inbox is
 * already self-scoped by the gateway's role/citizenId filter. Renders in
 * both shells: an officer identity sees items role-resolved to its kind
 * (e.g. every Engineering Officer); a citizen sees only its own items,
 * ownership-isolated by citizenId (F06-004).
 */
export function NotificationInbox() {
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const isCitizen = identity.kind === "citizen";

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["inAppNotifications", isCitizen ? identity.citizenId : identity.kind],
    queryFn: () =>
      isCitizen
        ? inAppNotificationsGateway.listForCitizen(identity.citizenId!)
        : inAppNotificationsGateway.listForRole(identity.kind),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => inAppNotificationsGateway.markRead(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["inAppNotifications"] }),
  });

  const sorted = useMemo(
    () => [...(notifications ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notifications],
  );
  const unreadCount = sorted.filter((n) => n.status === "unread").length;

  return (
    <PageContainer>
      <PageHeader
        title="Notification Inbox"
        description="Persistent in-app notification centre with read status and source links — F12-001."
        actions={unreadCount > 0 ? <Badge variant="approve">{unreadCount} unread</Badge> : undefined}
      />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No notifications yet"
          description="Notifications raised against your identity will appear here as they happen."
        />
      ) : (
        <div className="flex flex-col gap-2">
          {sorted.map((notification) => (
            <Link
              key={notification.id}
              to={notification.sourceHref}
              onClick={() => {
                if (notification.status === "unread") markReadMutation.mutate(notification.id);
              }}
            >
              <Card
                className={cn(
                  "transition-colors hover:bg-accent/50",
                  notification.status === "unread" && "border-primary/40 bg-primary/5",
                )}
              >
                <CardContent className="flex items-start gap-3 py-4">
                  {notification.status === "unread" ? (
                    <BellRing className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <span className="mt-0.5 size-4 shrink-0" aria-hidden />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={cn("text-sm", notification.status === "unread" ? "font-semibold" : "font-medium")}>
                        {notification.title}
                      </span>
                      <span className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatTimestamp(notification.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{notification.message}</p>
                    <Badge variant="outline" className="w-fit">
                      {notification.sourceModule}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
