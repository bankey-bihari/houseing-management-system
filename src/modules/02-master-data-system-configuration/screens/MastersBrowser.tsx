import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Database, Download, Pencil, Plus, ShieldOff, TriangleAlert } from "lucide-react";

import { usePermission, useCanAct } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { SearchField } from "@/shared/components/SearchField";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { Textarea } from "@/shared/components/ui/textarea";
import { Switch } from "@/shared/components/ui/switch";
import type { ChargeAmountBasis, ChargeApplicability, MasterType, MasterValue } from "@/domain/types";
import { masterValuesGateway } from "../mocks/gateway";

const NO_PARENT = "__none__";

const APPLICABILITY_META: Record<ChargeApplicability, string> = {
  "per-unit": "Per Unit",
  "per-project": "Per Project",
};

const AMOUNT_BASIS_META: Record<ChargeAmountBasis, string> = {
  "fixed-amount": "Fixed Amount",
  "percentage-of-base-price": "Percentage of Base Price",
};

const masterValueSchema = z.object({
  value: z.string().trim().min(1, "Value is required"),
  code: z.string().trim().min(1, "Code is required"),
  description: z.string().trim().optional(),
  parentId: z.string(),
  status: z.enum(["active", "inactive"]),
  applicability: z.enum(["per-unit", "per-project"]),
  amountBasis: z.enum(["fixed-amount", "percentage-of-base-price"]),
  required: z.boolean(),
});

type MasterValueFormInput = z.infer<typeof masterValueSchema>;

const MASTER_TYPE_META: Record<MasterType, { label: string; description: string }> = {
  layout: { label: "Layout", description: "Housing layouts/schemes referenced by Project.name — F02-001." },
  "property-type": { label: "Property Type", description: "Project classification (Flats, Villas, Plots) — F02-001." },
  bhk: { label: "BHK", description: "Bedroom-configuration values used across units — F02-001." },
  facing: { label: "Facing", description: "Unit facing/orientation values — F02-001." },
  amenity: { label: "Amenity", description: "Project/unit amenity values — F02-001." },
  "charge-head": { label: "Charge Head", description: "Financial components applied to unit pricing — F02-002." },
  "document-type": { label: "Document Type", description: "Document/media classification used across modules — F02-002." },
};

const MASTER_TYPES = Object.keys(MASTER_TYPE_META) as MasterType[];

function toCsv(rows: MasterValue[]): string {
  const header = ["Master Type", "Code", "Value", "Parent", "Status"];
  const lines = rows.map((r) =>
    [MASTER_TYPE_META[r.masterType].label, r.code, r.value, r.parentId ?? "", r.status]
      .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header.join(","), ...lines].join("\n");
}

function downloadCsv(csv: string, fileName: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/** F02-005 — Master Activate, Deactivate & Export: the single generic masters screen the Phase-3 stub reuses across every F02-001/F02-002 master type instead of bespoke screens per master (docs/07-BUILD-SEQUENCE.md Phase 3). */
export function MastersBrowser() {
  const permission = usePermission("02");
  const canAct = useCanAct("02");
  const queryClient = useQueryClient();

  const [masterType, setMasterType] = useState<MasterType>("layout");
  const [search, setSearch] = useState("");
  const [pendingDeactivate, setPendingDeactivate] = useState<MasterValue | null>(null);
  const [dependency, setDependency] = useState<{ inUse: boolean; detail?: string } | null>(null);
  const [checkingDependency, setCheckingDependency] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingValue, setEditingValue] = useState<MasterValue | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["masterValues"], queryFn: masterValuesGateway.list });

  const rowsForType = useMemo(() => (data ?? []).filter((mv) => mv.masterType === masterType), [data, masterType]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rowsForType;
    return rowsForType.filter((mv) => mv.code.toLowerCase().includes(query) || mv.value.toLowerCase().includes(query));
  }, [rowsForType, search]);

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: MasterValue["status"] }) => masterValuesGateway.setStatus(id, status),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["masterValues"] });
      toast.success(updated.status === "active" ? `${updated.value} activated` : `${updated.value} deactivated`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  async function handleDeactivateClick(mv: MasterValue) {
    setPendingDeactivate(mv);
    setDependency(null);
    setCheckingDependency(true);
    try {
      const result = await masterValuesGateway.checkDependency(mv.id);
      setDependency(result);
    } catch (error) {
      toast.error((error as Error).message);
      setPendingDeactivate(null);
    } finally {
      setCheckingDependency(false);
    }
  }

  function confirmDeactivate() {
    if (!pendingDeactivate) return;
    statusMutation.mutate({ id: pendingDeactivate.id, status: "inactive" });
    setPendingDeactivate(null);
    setDependency(null);
  }

  function handleExport() {
    downloadCsv(toCsv(filteredRows), `${masterType}-master-register.csv`);
    toast.success("Master register exported");
  }

  const saveMutation = useMutation({
    mutationFn: (values: MasterValueFormInput) => {
      const parentId = values.parentId === NO_PARENT ? undefined : values.parentId;
      const typeSpecific =
        masterType === "charge-head"
          ? { applicability: values.applicability, amountBasis: values.amountBasis }
          : masterType === "document-type"
            ? { required: values.required }
            : {};
      if (editingValue) {
        return masterValuesGateway.update(editingValue.id, {
          value: values.value,
          code: values.code,
          description: values.description || undefined,
          parentId,
          status: values.status,
          ...typeSpecific,
        });
      }
      return masterValuesGateway.create({
        masterType,
        value: values.value,
        code: values.code,
        description: values.description || undefined,
        parentId,
        ...typeSpecific,
      });
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["masterValues"] });
      toast.success(editingValue ? `${saved.value} updated` : `${saved.value} created`);
      setEditorOpen(false);
      setEditingValue(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function openCreateDialog() {
    setEditingValue(null);
    setEditorOpen(true);
  }

  function openEditDialog(mv: MasterValue) {
    setEditingValue(mv);
    setEditorOpen(true);
  }

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Master Data & System Configuration"
          description="Your current identity doesn't have access to master registers."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Master Registers"
        description={MASTER_TYPE_META[masterType].description}
        actions={
          <div className="flex items-center gap-2">
            <Select value={masterType} onValueChange={(v) => setMasterType(v as MasterType)}>
              <SelectTrigger className="w-[200px]" aria-label="Master type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MASTER_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {MASTER_TYPE_META[type].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={filteredRows.length === 0}>
              <Download className="size-4" />
              Export
            </Button>
            {canAct ? (
              <Button size="sm" onClick={openCreateDialog}>
                <Plus className="size-4" />
                Add value
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by code or value"
        aria-label="Search master register"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No values found"
          description={`No ${MASTER_TYPE_META[masterType].label.toLowerCase()} values match your search.`}
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Parent</TableHead>
              <TableHead>Status</TableHead>
              {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((mv) => (
              <TableRow key={mv.id}>
                <TableCell className="font-medium">{mv.code}</TableCell>
                <TableCell>{mv.value}</TableCell>
                <TableCell className="text-muted-foreground">{mv.parentId ?? "—"}</TableCell>
                <TableCell>
                  <Badge variant={mv.status === "active" ? "create" : "outline"} className="capitalize">
                    {mv.status}
                  </Badge>
                </TableCell>
                {canAct ? (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => openEditDialog(mv)}>
                        <Pencil className="size-4" />
                        Edit
                      </Button>
                      {mv.status === "active" ? (
                        <Button variant="outline" size="sm" onClick={() => handleDeactivateClick(mv)}>
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => statusMutation.mutate({ id: mv.id, status: "active" })}
                        >
                          Activate
                        </Button>
                      )}
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={pendingDeactivate !== null} onOpenChange={(open) => !open && setPendingDeactivate(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate {pendingDeactivate?.value}?</DialogTitle>
            <DialogDescription>
              Inactive values are unavailable for new use but retained on historical records — F02-005.
            </DialogDescription>
          </DialogHeader>
          {checkingDependency ? (
            <Skeleton className="h-12 w-full" />
          ) : dependency?.inUse ? (
            <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
              <div>
                <p className="font-medium text-destructive">Dependency warning</p>
                <p className="text-muted-foreground">{dependency.detail}</p>
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDeactivate(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDeactivate} disabled={checkingDependency}>
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <MasterValueDialog
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) setEditingValue(null);
        }}
        masterType={masterType}
        editingValue={editingValue}
        parentOptions={rowsForType.filter((mv) => mv.status === "active" && mv.id !== editingValue?.id)}
        onSubmit={(values) => saveMutation.mutate(values)}
        submitting={saveMutation.isPending}
      />
    </PageContainer>
  );
}

interface MasterValueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  masterType: MasterType;
  editingValue: MasterValue | null;
  parentOptions: MasterValue[];
  onSubmit: (values: MasterValueFormInput) => void;
  submitting: boolean;
}

/** F02-001 — create/edit dialog for a master value; parent picker is self-referential within the same masterType (active rows only, per "active parent required"). F02-002 adds applicability/amount-basis for charge-head rows and a required flag for document-type rows. */
function MasterValueDialog({
  open,
  onOpenChange,
  masterType,
  editingValue,
  parentOptions,
  onSubmit,
  submitting,
}: MasterValueDialogProps) {
  const masterTypeLabel = MASTER_TYPE_META[masterType].label;

  const form = useForm<MasterValueFormInput>({
    resolver: zodResolver(masterValueSchema),
    defaultValues: {
      value: "",
      code: "",
      description: "",
      parentId: NO_PARENT,
      status: "active",
      applicability: "per-unit",
      amountBasis: "fixed-amount",
      required: false,
    },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      value: editingValue?.value ?? "",
      code: editingValue?.code ?? "",
      description: editingValue?.description ?? "",
      parentId: editingValue?.parentId ?? NO_PARENT,
      status: editingValue?.status ?? "active",
      applicability: editingValue?.applicability ?? "per-unit",
      amountBasis: editingValue?.amountBasis ?? "fixed-amount",
      required: editingValue?.required ?? false,
    });
  }, [open, editingValue, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingValue ? `Edit ${masterTypeLabel} value` : `Add ${masterTypeLabel} value`}</DialogTitle>
          <DialogDescription>Value, code, description, parent context, and status — F02-001.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Value</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. Kaveri Nagar" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Code</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g. KAVERI-NAGAR" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea {...field} placeholder="Optional notes" rows={2} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="parentId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent context</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value={NO_PARENT}>No parent</SelectItem>
                      {parentOptions.map((mv) => (
                        <SelectItem key={mv.id} value={mv.id}>
                          {mv.value} ({mv.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {masterType === "charge-head" ? (
              <>
                <FormField
                  control={form.control}
                  name="applicability"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Applicability</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(APPLICABILITY_META).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="amountBasis"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Amount Basis</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {Object.entries(AMOUNT_BASIS_META).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            ) : null}
            {masterType === "document-type" ? (
              <FormField
                control={form.control}
                name="required"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-md border p-3">
                    <FormLabel className="mb-0">Required</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : null}
            {editingValue ? (
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-md border p-3">
                    <FormLabel className="mb-0">Active</FormLabel>
                    <FormControl>
                      <Switch
                        checked={field.value === "active"}
                        onCheckedChange={(checked) => field.onChange(checked ? "active" : "inactive")}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {editingValue ? "Save changes" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
