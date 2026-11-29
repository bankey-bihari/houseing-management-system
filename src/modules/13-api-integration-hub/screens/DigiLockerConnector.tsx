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
  DIGILOCKER_CONSENT_RECORDS,
  DIGILOCKER_PERMITTED_DOCUMENT_TYPES,
  type DigiLockerRetrievalStatus,
} from "../mocks/fixtures";

type BadgeVariant = "outline" | "view" | "destructive";

const STATUS_LABEL: Record<DigiLockerRetrievalStatus, string> = {
  retrieved: "Retrieved",
  failed: "Failed",
  "consent-pending": "Consent Pending",
};
const STATUS_BADGE: Record<DigiLockerRetrievalStatus, BadgeVariant> = {
  retrieved: "view",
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
 * F13-003 — DigiLocker Connector (Optional). Consent-led authorization setup
 * (permitted document-type mapping) plus consent/outcome history. Manual
 * upload remains the mandatory baseline — this connector only supplements it.
 */
export function DigiLockerConnector() {
  const badge = usePermission("13");
  const canAct = useCanAct("13", ["F"]);
  const [permittedTypes, setPermittedTypes] = useState(DIGILOCKER_PERMITTED_DOCUMENT_TYPES);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No API Integration Hub access"
          description="DigiLocker authorization setup and consent history are only available to Super Administrator, with read-only oversight for Auditor."
        />
      </PageContainer>
    );
  }

  function togglePermitted(id: string) {
    setPermittedTypes((prev) =>
      prev.map((docType) => (docType.id === id ? { ...docType, permitted: !docType.permitted } : docType)),
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="DigiLocker Connector"
        description="Consent-led authorization setup and consent/outcome history — F13-003."
      />

      <Card>
        <CardHeader>
          <CardTitle>Consent-Led Authorization Setup</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {permittedTypes.map((docType) => (
            <div key={docType.id} className="flex items-center justify-between rounded-md border p-3">
              <span className="text-sm font-medium">{docType.label}</span>
              <Switch
                checked={docType.permitted}
                onCheckedChange={() => togglePermitted(docType.id)}
                disabled={!canAct}
                aria-label={`Permit ${docType.label} retrieval`}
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
                <TableHead>Document Type</TableHead>
                <TableHead>Retrieval Status</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {DIGILOCKER_CONSENT_RECORDS.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">{record.citizenRef}</TableCell>
                  <TableCell>{record.documentType}</TableCell>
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
