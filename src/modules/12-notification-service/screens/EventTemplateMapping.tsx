import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ShieldOff } from "lucide-react";

import { useCanAct, usePermission } from "@/auth/usePermission";
import type { NotificationDeliveryChannel } from "@/domain/types";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { eventAlertMappingsGateway } from "../mocks/gateway";

const CHANNEL_LABEL: Record<NotificationDeliveryChannel, string> = {
  sms: "SMS",
  email: "Email",
  "in-app": "In-App",
};

/**
 * F12-005 — Process Event Alert Orchestration: the configured dispatch
 * policy table itself (event type → template → channels → recipient-
 * resolution rule). "One configured dispatch policy per business event at
 * go-live" (Security) — the mapping set is fixed, so the only operator
 * action here is suspending/resuming a policy's `status`, not authoring
 * new rules.
 */
export function EventTemplateMapping() {
  const badge = usePermission("12");
  const canEdit = useCanAct("12", ["F"]);
  const queryClient = useQueryClient();

  const { data: mappings, isLoading } = useQuery({
    queryKey: ["eventAlertMappings"],
    queryFn: eventAlertMappingsGateway.list,
  });

  const setStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "active" | "inactive" }) =>
      eventAlertMappingsGateway.setStatus(id, status),
    onSuccess: (mapping) => {
      queryClient.invalidateQueries({ queryKey: ["eventAlertMappings"] });
      toast.success(`${mapping.eventLabel} ${mapping.status === "active" ? "activated" : "deactivated"}`);
    },
    onError: () => toast.error("Could not update this dispatch policy"),
  });

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No notification service access"
          description="Event/template mapping is only available to Super Administrator and Auditor."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Event → Template Mapping"
        description="Configured dispatch policy per lifecycle event: template, channels, and recipient-resolution rule — F12-005."
      />

      {isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Event</TableHead>
              <TableHead>Source Module</TableHead>
              <TableHead>Template</TableHead>
              <TableHead>Channels</TableHead>
              <TableHead>Recipient Rule</TableHead>
              <TableHead>Active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(mappings ?? []).map((mapping) => (
              <TableRow key={mapping.id}>
                <TableCell className="font-medium">{mapping.eventLabel}</TableCell>
                <TableCell className="text-muted-foreground">{mapping.sourceModule}</TableCell>
                <TableCell className="text-muted-foreground">{mapping.templateRef}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {mapping.channels.map((channel) => (
                      <Badge key={channel} variant="outline">
                        {CHANNEL_LABEL[channel]}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{mapping.recipientRule}</TableCell>
                <TableCell>
                  <Switch
                    checked={mapping.status === "active"}
                    disabled={!canEdit || setStatusMutation.isPending}
                    onCheckedChange={(checked) =>
                      setStatusMutation.mutate({ id: mapping.id, status: checked ? "active" : "inactive" })
                    }
                    aria-label={`Toggle ${mapping.eventLabel} dispatch policy active`}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
