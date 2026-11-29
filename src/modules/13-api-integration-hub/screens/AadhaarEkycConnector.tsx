import { useState } from "react";
import { ShieldOff } from "lucide-react";

import { useCanAct, usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Switch } from "@/shared/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  AADHAAR_EKYC_OUTCOME_RECORDS,
  AADHAAR_EKYC_VERIFICATION_PURPOSES,
  type AadhaarEkycOutcomeStatus,
} from "../mocks/fixtures";

type BadgeVariant = "outline" | "view" | "destructive";

const STATUS_LABEL: Record<AadhaarEkycOutcomeStatus, string> = {
  verified: "Verified",
  failed: "Failed",
  "consent-pending": "Consent Pending",
};
const STATUS_BADGE: Record<AadhaarEkycOutcomeStatus, BadgeVariant> = {
  verified: "view",
  failed: "destructive",
  "consent-pending": "outline",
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
 * F13-004 — Aadhaar eKYC Connector (Optional). Eligible-purpose selection
 * setup plus consent/outcome history. eKYC does not replace baseline
 * registration unless BDA formally approves the change.
 */
export function AadhaarEkycConnector() {
  const badge = usePermission("13");
  const canAct = useCanAct("13", ["F"]);
  const [purposes, setPurposes] = useState(AADHAAR_EKYC_VERIFICATION_PURPOSES);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No API Integration Hub access"
          description="Aadhaar eKYC purpose setup and consent history are only available to Super Administrator, with read-only oversight for Auditor."
        />
      </PageContainer>
    );
  }

  function togglePurpose(id: string) {
    setPurposes((prev) =>
      prev.map((purpose) => (purpose.id === id ? { ...purpose, permitted: !purpose.permitted } : purpose)),
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Aadhaar eKYC Connector"
        description="Eligible-purpose selection setup and consent/outcome history — F13-004."
      />

      <Card>
        <CardHeader>
          <CardTitle>Verification-Purpose Setup</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {purposes.map((purpose) => (
            <div key={purpose.id} className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm font-medium">{purpose.label}</span>
              <Switch
                checked={purpose.permitted}
                onCheckedChange={() => togglePurpose(purpose.id)}
                disabled={!canAct}
                aria-label={`Permit ${purpose.label}`}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Consent / Outcome History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Citizen Ref</TableHead>
                <TableHead>Purpose</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {AADHAAR_EKYC_OUTCOME_RECORDS.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">{record.citizenRef}</TableCell>
                  <TableCell>{record.purpose}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[record.status]}>{STATUS_LABEL[record.status]}</Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatTimestamp(record.timestamp)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
