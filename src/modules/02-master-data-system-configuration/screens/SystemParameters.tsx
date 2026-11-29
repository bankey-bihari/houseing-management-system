import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Settings2, ShieldOff } from "lucide-react";

import { usePermission, useCanAct } from "@/auth/usePermission";
import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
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
import { Switch } from "@/shared/components/ui/switch";
import type { SystemParameter } from "@/domain/types";
import { systemParametersGateway } from "../mocks/gateway";

const parameterFormSchema = z.object({
  value: z.number().finite("Enter a valid number"),
  status: z.enum(["active", "inactive"]),
});

type ParameterFormInput = z.infer<typeof parameterFormSchema>;

/** F02-003 — System Parameters Config: named housing-policy values (balance-due period, auto-cancel threshold, refund deduction %), each read live by its owning flow. Parameter keys are controlled (Business Rules), so this screen only edits existing rows — it never creates or deletes one. */
export function SystemParameters() {
  const permission = usePermission("02");
  const canAct = useCanAct("02");
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const [editingParam, setEditingParam] = useState<SystemParameter | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["systemParameters"], queryFn: systemParametersGateway.list });

  const updateMutation = useMutation({
    mutationFn: (values: { value: number; status: SystemParameter["status"] }) =>
      systemParametersGateway.update(editingParam!.id, values, identity.label),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["systemParameters"] });
      toast.success(`${updated.label} updated`);
      setEditingParam(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Master Data & System Configuration"
          description="Your current identity doesn't have access to system parameters."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader title="System Parameters" description="Configurable housing-policy values — F02-003." />

      {isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={Settings2} title="No parameters configured" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Parameter</TableHead>
              <TableHead>Value</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Updated</TableHead>
              {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((param) => (
              <TableRow key={param.id}>
                <TableCell className="font-medium">{param.label}</TableCell>
                <TableCell>
                  {param.value}
                  {param.unit ? ` ${param.unit}` : ""}
                </TableCell>
                <TableCell>
                  <Badge variant={param.status === "active" ? "create" : "outline"} className="capitalize">
                    {param.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {param.updatedBy} · {new Date(param.updatedAt).toLocaleDateString()}
                </TableCell>
                {canAct ? (
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setEditingParam(param)}>
                      <Pencil className="size-4" />
                      Edit
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ParameterDialog
        param={editingParam}
        onOpenChange={(open) => !open && setEditingParam(null)}
        onSubmit={(values) => updateMutation.mutate(values)}
        submitting={updateMutation.isPending}
      />
    </PageContainer>
  );
}

interface ParameterDialogProps {
  param: SystemParameter | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: { value: number; status: SystemParameter["status"] }) => void;
  submitting: boolean;
}

/** F02-003 "numeric/range checks for policy values" — value bounds come from the parameter's own `min`/`max` (mirrored by `systemParametersGateway.update`'s server-side check). */
function ParameterDialog({ param, onOpenChange, onSubmit, submitting }: ParameterDialogProps) {
  const form = useForm<ParameterFormInput>({
    resolver: zodResolver(parameterFormSchema),
    defaultValues: { value: 0, status: "active" },
  });

  useEffect(() => {
    if (!param) return;
    form.reset({ value: param.value, status: param.status });
  }, [param, form]);

  return (
    <Dialog open={param !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {param?.label}</DialogTitle>
          <DialogDescription>
            {param?.min !== undefined && param?.max !== undefined
              ? `Value must be between ${param.min} and ${param.max}${param.unit ? ` ${param.unit}` : ""}.`
              : "Value and effective status — F02-003."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <FormField
              control={form.control}
              name="value"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Value{param?.unit ? ` (${param.unit})` : ""}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      value={field.value}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      onChange={(e) => field.onChange(e.target.valueAsNumber)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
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
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
