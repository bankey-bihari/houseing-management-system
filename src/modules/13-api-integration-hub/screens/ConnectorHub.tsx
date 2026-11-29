import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp, ShieldOff, TriangleAlert } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { CONNECTORS, RECONCILIATION_EXCEPTIONS, type ConnectorHealth, type ConnectorMode } from "../mocks/fixtures";

type BadgeVariant = "outline" | "approve" | "view" | "destructive";

const MODE_LABEL: Record<ConnectorMode, string> = {
  sandbox: "Sandbox",
  production: "Production",
};
const MODE_BADGE: Record<ConnectorMode, BadgeVariant> = {
  sandbox: "outline",
  production: "approve",
};

const HEALTH_LABEL: Record<ConnectorHealth, string> = {
  healthy: "Healthy",
  degraded: "Degraded",
  down: "Down",
};
const HEALTH_BADGE: Record<ConnectorHealth, BadgeVariant> = {
  healthy: "view",
  degraded: "outline",
  down: "destructive",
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
 * F13-001/F13-003/F13-004 — connector status/config only. Reconciliation
 * (F13-002) is its own screen, ReconciliationExceptions.
 * Phase-3 stub (docs/07-BUILD-SEQUENCE.md). Credential fields are
 * display-only masked values — mock prototype, no real config write path.
 */
export function ConnectorHub() {
  const badge = usePermission("13");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No API Integration Hub access"
          description="Connector status and configuration are only available to Super Administrator, with read-only oversight for Auditor."
        />
      </PageContainer>
    );
  }

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const openExceptionCount = RECONCILIATION_EXCEPTIONS.length;

  return (
    <PageContainer>
      <PageHeader
        title="Connector Hub"
        description="Payment Gateway, DigiLocker, and Aadhaar eKYC connector status/config — F13-001, F13-003, F13-004."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to="reconciliation">
              <TriangleAlert className="size-4" />
              Reconciliation Exceptions
              {openExceptionCount > 0 ? <Badge variant="destructive">{openExceptionCount}</Badge> : null}
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        {CONNECTORS.map((connector) => {
          const isExpanded = expanded.has(connector.id);
          return (
            <Card key={connector.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>{connector.name}</span>
                  <Badge variant={MODE_BADGE[connector.mode]}>{MODE_LABEL[connector.mode]}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Health</span>
                  <Badge variant={HEALTH_BADGE[connector.health]}>{HEALTH_LABEL[connector.health]}</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Last callback</span>
                  <span>{formatTimestamp(connector.lastCallbackAt)}</span>
                </div>

                <Button variant="outline" size="sm" onClick={() => toggleExpanded(connector.id)}>
                  {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                  {isExpanded ? "Hide config" : "Show config"}
                </Button>

                {isExpanded ? (
                  <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
                    {connector.credentialFields.map((field) => (
                      <div key={field.label} className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">{field.label}</span>
                        <span className="font-mono">{field.maskedValue}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </PageContainer>
  );
}
