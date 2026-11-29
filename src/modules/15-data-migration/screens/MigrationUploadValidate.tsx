import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowUpRight, CheckCircle2, Download, RefreshCw, ShieldOff, XCircle } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { delay, LATENCY } from "@/mocks/delay";
import { MIGRATION_TEMPLATES, INITIAL_VALIDATION_RESULT, runMockValidation } from "../mocks/fixtures";

/**
 * F15-001 — Migration Templates & Validation. Per docs/07-BUILD-SEQUENCE.md
 * Phase 3, this is the one Module 15 screen built to demo depth: an
 * upload/validate/reconcile shell, not the full trial-vs-final cutover
 * ceremony (F15-005 stays unbuilt). Super Administrator only
 * (modules/15 roles-in-module.md — the vendor/BDA hands-on work happens
 * under this Post).
 */
export function MigrationUploadValidate() {
  const badge = usePermission("15");
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [result, setResult] = useState(INITIAL_VALIDATION_RESULT);
  const [isValidating, setIsValidating] = useState(false);

  if (badge !== "F") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Super Administrator access only"
          description="Migration templates and validation are restricted to the Super Administrator Post — see modules/15-data-migration/roles-in-module.md."
        />
      </PageContainer>
    );
  }

  async function handleRevalidate() {
    setIsValidating(true);
    await delay(LATENCY.write);
    setResult(runMockValidation());
    setIsValidating(false);
    toast.success("Validation re-run complete");
  }

  return (
    <PageContainer>
      <PageHeader
        title="Migration Templates & Validation"
        description="Agreed templates and field-level validation for legacy project, unit, booking, and applicant extracts (F15-001)."
      />

      <Card>
        <CardHeader>
          <CardTitle>Migration templates</CardTitle>
          <CardDescription>Download the agreed template before preparing an extract.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {MIGRATION_TEMPLATES.map((template) => (
            <div
              key={template.id}
              className="flex items-center justify-between gap-4 rounded-md border border-border px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium">{template.name}</p>
                <p className="text-xs text-muted-foreground">{template.description}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => toast.success(`Downloaded ${template.fileName} (prototype — no real file)`)}
              >
                <Download className="size-3.5" />
                Download
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Upload extract</CardTitle>
          <CardDescription>Prepared extracts are validated against the template's field-level rules.</CardDescription>
        </CardHeader>
        <CardContent>
          <FileUpload files={files} onChange={setFiles} accept=".csv,.xlsx" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Validation result</CardTitle>
            <CardDescription>
              Last run {new Date(result.lastRunAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
            </CardDescription>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleRevalidate} disabled={isValidating}>
            <RefreshCw className={isValidating ? "size-3.5 animate-spin" : "size-3.5"} />
            Revalidate
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-border px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Rows validated</p>
              <p className="text-2xl font-semibold tabular-nums">{result.rowsValidated}</p>
            </div>
            <div className="rounded-md border border-border px-4 py-3">
              <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <CheckCircle2 className="size-3.5" /> Passed
              </p>
              <p className="text-2xl font-semibold tabular-nums">{result.rowsPassed}</p>
            </div>
            <div className="rounded-md border border-border px-4 py-3">
              <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <XCircle className="size-3.5" /> Failed
              </p>
              <p className="text-2xl font-semibold tabular-nums">{result.rowsFailed}</p>
            </div>
          </div>

          <Button variant="outline" size="sm" className="self-start" asChild>
            <Link to="exceptions">
              View exception register
              <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
