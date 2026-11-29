import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { ArrowLeft, Download, Eye, FileQuestion, Pencil, RefreshCw, ShieldOff, Trash2, Upload as UploadIcon } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { FilterBar, type FilterDef } from "@/shared/components/FilterBar";
import { SearchField } from "@/shared/components/SearchField";
import { FileUpload, type UploadedFile } from "@/shared/components/FileUpload";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

import { projectsGateway } from "../mocks/gateway";
import type { ProjectDocument, ProjectDocumentType } from "@/domain/types";

const DOCUMENT_TYPE_LABEL: Record<ProjectDocumentType, string> = {
  photograph: "Photograph",
  brochure: "Brochure",
  "layout-plan": "Layout Plan",
  "supporting-document": "Supporting Document",
};

const DOCUMENT_TYPES = Object.keys(DOCUMENT_TYPE_LABEL) as ProjectDocumentType[];

const REGISTER_PATH = "/console/projects";

type DialogState =
  | { kind: "upload" }
  | { kind: "replace"; doc: ProjectDocument }
  | { kind: "reclassify"; doc: ProjectDocument }
  | { kind: "remove"; doc: ProjectDocument }
  | { kind: "preview"; doc: ProjectDocument }
  | null;

function formatFileSize(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}

/** Highest version per `lineageId` is current; every other version of the same lineage is superseded. Derived, never stored. */
function withCurrentFlag(documents: ProjectDocument[]): Array<ProjectDocument & { isCurrent: boolean }> {
  const maxVersion = new Map<string, number>();
  for (const doc of documents) {
    maxVersion.set(doc.lineageId, Math.max(doc.version, maxVersion.get(doc.lineageId) ?? 0));
  }
  return documents.map((doc) => ({ ...doc, isCurrent: doc.version === maxVersion.get(doc.lineageId) }));
}

/** F03-002 — Project Documents & Media: upload/version/replace/classify/preview/download. */
export function ProjectDocumentsMedia() {
  const { projectId } = useParams<{ projectId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();
  const badge = usePermission("03");

  const canView = identity.kind !== "citizen" && badge !== "—";
  const canAct = badge === "F";

  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [dialog, setDialog] = useState<DialogState>(null);
  const [documentType, setDocumentType] = useState<ProjectDocumentType>("photograph");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [reason, setReason] = useState("");
  const [files, setFiles] = useState<UploadedFile[]>([]);

  const { data: project, isLoading } = useQuery({
    queryKey: ["projects", projectId],
    queryFn: () => projectsGateway.get(projectId!),
    enabled: !!projectId && canView,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["projects"] });

  const uploadMutation = useMutation({
    mutationFn: () =>
      projectsGateway.uploadDocument(project!.id, identity.label, {
        documentType,
        title,
        description: description || undefined,
        fileName: files[0].name,
        fileSize: files[0].size,
      }),
    onSuccess: () => {
      invalidate();
      toast.success("Document uploaded");
      closeDialog();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const replaceMutation = useMutation({
    mutationFn: (doc: ProjectDocument) =>
      projectsGateway.replaceDocument(project!.id, doc.lineageId, identity.label, {
        fileName: files[0].name,
        fileSize: files[0].size,
        reason,
      }),
    onSuccess: (updated) => {
      invalidate();
      toast.success(`${updated.name} — document replaced`);
      closeDialog();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reclassifyMutation = useMutation({
    mutationFn: (doc: ProjectDocument) =>
      projectsGateway.reclassifyDocument(project!.id, doc.lineageId, { documentType, title, description: description || undefined }),
    onSuccess: () => {
      invalidate();
      toast.success("Document reclassified");
      closeDialog();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const removeMutation = useMutation({
    mutationFn: (doc: ProjectDocument) => projectsGateway.removeDocument(project!.id, doc.lineageId),
    onSuccess: () => {
      invalidate();
      toast.success("Document removed");
      closeDialog();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const downloadMutation = useMutation({
    mutationFn: (doc: ProjectDocument) => projectsGateway.recordDocumentDownload(project!.id, doc.id, identity.label),
    onSuccess: (_updated, doc) => {
      invalidate();
      toast.success(`Downloaded ${doc.fileName} (prototype — no real file)`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!canView) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Documents & Media not available"
          description="This identity has no access to Module 03 — switch to the Engineering Officer or an oversight identity."
        />
      </PageContainer>
    );
  }

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!project) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Project not found"
          description={`No project exists with reference ${projectId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Project Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const documents = withCurrentFlag(project.documents)
    .filter((doc) => typeFilter === "all" || doc.documentType === typeFilter)
    .filter((doc) => statusFilter === "all" || (statusFilter === "current" ? doc.isCurrent : !doc.isCurrent))
    .filter((doc) => !search.trim() || doc.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => (a.lineageId === b.lineageId ? b.version - a.version : a.title.localeCompare(b.title)));

  const filters: FilterDef[] = [
    {
      id: "type",
      label: "Document type",
      value: typeFilter,
      onChange: setTypeFilter,
      options: [{ label: "All types", value: "all" }, ...DOCUMENT_TYPES.map((t) => ({ label: DOCUMENT_TYPE_LABEL[t], value: t }))],
    },
    {
      id: "status",
      label: "Status",
      value: statusFilter,
      onChange: setStatusFilter,
      options: [
        { label: "All statuses", value: "all" },
        { label: "Current", value: "current" },
        { label: "Superseded", value: "superseded" },
      ],
    },
  ];

  function closeDialog() {
    setDialog(null);
    setDocumentType("photograph");
    setTitle("");
    setDescription("");
    setReason("");
    setFiles([]);
  }

  function openUpload() {
    closeDialog();
    setDialog({ kind: "upload" });
  }

  function openReplace(doc: ProjectDocument) {
    closeDialog();
    setDialog({ kind: "replace", doc });
  }

  function openReclassify(doc: ProjectDocument) {
    closeDialog();
    setDocumentType(doc.documentType);
    setTitle(doc.title);
    setDescription(doc.description ?? "");
    setDialog({ kind: "reclassify", doc });
  }

  function openRemove(doc: ProjectDocument) {
    closeDialog();
    setDialog({ kind: "remove", doc });
  }

  function openPreview(doc: ProjectDocument) {
    closeDialog();
    setDialog({ kind: "preview", doc });
  }

  function submitUpload() {
    const currentFileNames = withCurrentFlag(project!.documents)
      .filter((d) => d.isCurrent)
      .map((d) => d.fileName);
    if (files[0] && currentFileNames.includes(files[0].name)) {
      toast.warning(`A document named "${files[0].name}" already exists on this project.`);
    }
    uploadMutation.mutate();
  }

  const uploadDisabled = !title.trim() || files.length !== 1 || uploadMutation.isPending;
  const replaceDisabled = !reason.trim() || files.length !== 1 || replaceMutation.isPending;
  const reclassifyDisabled = !title.trim() || reclassifyMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title={`Documents & Media — ${project.name}`}
        description="Upload, version, replace, classify, preview, and download this project's documents and media — F03-002."
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link to="../..">
                <ArrowLeft />
                Back to Project Register
              </Link>
            </Button>
            {canAct ? (
              <Button size="sm" onClick={openUpload}>
                <UploadIcon className="size-4" />
                Upload Document
              </Button>
            ) : null}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <SearchField value={search} onChange={setSearch} placeholder="Search by title…" aria-label="Search documents by title" />
          <FilterBar
            filters={filters}
            onClearAll={() => {
              setTypeFilter("all");
              setStatusFilter("all");
              setSearch("");
            }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Project Document Register</CardTitle>
        </CardHeader>
        <CardContent>
          {documents.length === 0 ? (
            <EmptyState
              icon={FileQuestion}
              title="No documents match these filters"
              description={
                project.documents.length === 0
                  ? "No documents or media have been uploaded to this project yet."
                  : "Try clearing the filters above."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Uploaded By</TableHead>
                  <TableHead>Uploaded At</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-px whitespace-nowrap"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="font-medium">{doc.title}</div>
                      <div className="text-sm text-muted-foreground">{doc.fileName} · {formatFileSize(doc.fileSize)}</div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{DOCUMENT_TYPE_LABEL[doc.documentType]}</TableCell>
                    <TableCell className="font-tabular">v{doc.version}</TableCell>
                    <TableCell className="text-muted-foreground">{doc.uploadedBy}</TableCell>
                    <TableCell className="text-muted-foreground">{format(new Date(doc.uploadedAt), "d MMM yyyy, h:mm a")}</TableCell>
                    <TableCell>
                      <Badge variant={doc.isCurrent ? "create" : "outline"}>{doc.isCurrent ? "Current" : "Superseded"}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="ghost" size="icon-sm" aria-label={`Preview ${doc.title}`} onClick={() => openPreview(doc)}>
                          <Eye className="size-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Download ${doc.title}`}
                          onClick={() => downloadMutation.mutate(doc)}
                        >
                          <Download className="size-3.5" />
                        </Button>
                        {canAct && doc.isCurrent ? (
                          <>
                            <Button variant="ghost" size="icon-sm" aria-label={`Replace ${doc.title}`} onClick={() => openReplace(doc)}>
                              <RefreshCw className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Reclassify ${doc.title}`}
                              onClick={() => openReclassify(doc)}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon-sm" aria-label={`Remove ${doc.title}`} onClick={() => openRemove(doc)}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialog?.kind === "upload"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>Classify, title, and attach a new document or media item for this project.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Document Type</Label>
              <Select value={documentType} onValueChange={(v) => setDocumentType(v as ProjectDocumentType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOCUMENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {DOCUMENT_TYPE_LABEL[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label>Title</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Master Layout Plan" />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Description (optional)</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>
            <FileUpload files={files} onChange={setFiles} multiple={false} label="Drag & drop a file, or click to browse" />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button disabled={uploadDisabled} onClick={submitUpload}>
              Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "replace"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          {dialog?.kind === "replace" ? (
            <>
              <DialogHeader>
                <DialogTitle>Replace Document</DialogTitle>
                <DialogDescription>
                  {dialog.doc.title} (currently version {dialog.doc.version}) is superseded by the new file. The prior copy is kept in
                  history. A reason is required.
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <FileUpload files={files} onChange={setFiles} multiple={false} label="Drag & drop the replacement file, or click to browse" />
                <div className="flex flex-col gap-2">
                  <Label>Replacement Reason</Label>
                  <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Required…" />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button disabled={replaceDisabled} onClick={() => replaceMutation.mutate(dialog.doc)}>
                  Replace
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "reclassify"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          {dialog?.kind === "reclassify" ? (
            <>
              <DialogHeader>
                <DialogTitle>Reclassify Document</DialogTitle>
                <DialogDescription>Update the type, title, or description of the current copy — the file itself is unchanged.</DialogDescription>
              </DialogHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label>Document Type</Label>
                  <Select value={documentType} onValueChange={(v) => setDocumentType(v as ProjectDocumentType)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DOCUMENT_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {DOCUMENT_TYPE_LABEL[t]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Title</Label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label>Description (optional)</Label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button disabled={reclassifyDisabled} onClick={() => reclassifyMutation.mutate(dialog.doc)}>
                  Save
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "remove"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          {dialog?.kind === "remove" ? (
            <>
              <DialogHeader>
                <DialogTitle>Remove Document</DialogTitle>
                <DialogDescription>
                  "{dialog.doc.title}" and all {dialog.doc.version} prior version{dialog.doc.version === 1 ? "" : "s"} will be removed from
                  the project record. This cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">Cancel</Button>
                </DialogClose>
                <Button variant="destructive" disabled={removeMutation.isPending} onClick={() => removeMutation.mutate(dialog.doc)}>
                  Remove
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={dialog?.kind === "preview"} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          {dialog?.kind === "preview" ? (
            <>
              <DialogHeader>
                <DialogTitle>{dialog.doc.title}</DialogTitle>
                <DialogDescription>
                  Prototype preview — metadata only, no real file content is stored (consistent with this app having no backend).
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <dt className="text-muted-foreground">Type</dt>
                <dd className="font-medium">{DOCUMENT_TYPE_LABEL[dialog.doc.documentType]}</dd>
                <dt className="text-muted-foreground">Version</dt>
                <dd className="font-medium">v{dialog.doc.version}</dd>
                <dt className="text-muted-foreground">File</dt>
                <dd className="font-medium">
                  {dialog.doc.fileName} ({formatFileSize(dialog.doc.fileSize)})
                </dd>
                <dt className="text-muted-foreground">Uploaded By</dt>
                <dd className="font-medium">{dialog.doc.uploadedBy}</dd>
                <dt className="text-muted-foreground">Uploaded At</dt>
                <dd className="font-medium">{format(new Date(dialog.doc.uploadedAt), "d MMM yyyy, h:mm a")}</dd>
                {dialog.doc.replacementReason ? (
                  <>
                    <dt className="text-muted-foreground">Replacement Reason</dt>
                    <dd className="font-medium">{dialog.doc.replacementReason}</dd>
                  </>
                ) : null}
                {dialog.doc.description ? (
                  <>
                    <dt className="text-muted-foreground">Description</dt>
                    <dd className="font-medium">{dialog.doc.description}</dd>
                  </>
                ) : null}
              </dl>
              <DialogFooter>
                <Button variant="outline" onClick={() => downloadMutation.mutate(dialog.doc)}>
                  <Download className="size-4" />
                  Download
                </Button>
                <DialogClose asChild>
                  <Button>Close</Button>
                </DialogClose>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
