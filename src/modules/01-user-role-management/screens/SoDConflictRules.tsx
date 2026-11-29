import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Form, FormField, FormItem } from "@/shared/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { postsGateway, rolesGateway, sodConflictRuleGateway } from "../mocks/gateway";
import type { SodConflictRule } from "@/domain/types";

const ruleSchema = z
  .object({
    id: z.string().optional(),
    targetType: z.enum(["role", "post"]),
    targetId: z.string().min(1, "Select a Role or Post"),
    process: z.string().min(1, "Process is required"),
    proposeAction: z.string().min(1, "Propose action is required"),
    approveAction: z.string().min(1, "Approve action is required"),
    status: z.enum(["active", "inactive"]),
  })
  .refine((rule) => rule.proposeAction.trim().toLowerCase() !== rule.approveAction.trim().toLowerCase(), {
    message: "Propose and approve actions must differ",
    path: ["approveAction"],
  });

const formSchema = z.object({ rules: z.array(ruleSchema) }).refine(
  (values) => {
    const keys = values.rules.map((r) =>
      [r.targetType, r.targetId, r.process, r.proposeAction, r.approveAction]
        .map((part) => part.trim().toLowerCase())
        .join("|"),
    );
    return new Set(keys).size === keys.length;
  },
  { message: "Duplicate conflict rule — this Role/Post, process, and action pair already has a rule", path: ["rules"] },
);

type FormValues = z.infer<typeof formSchema>;
type RuleFormValue = FormValues["rules"][number];

function emptyRule(): RuleFormValue {
  return { targetType: "role", targetId: "", process: "", proposeAction: "", approveAction: "", status: "active" };
}

/** F01-007 — Segregation-of-Duties Enforcement: conflict-rule policy register (Role/Post/action pairs). */
export function SoDConflictRules() {
  const queryClient = useQueryClient();

  const { data: rules, isLoading: loadingRules } = useQuery({
    queryKey: ["sodConflictRules"],
    queryFn: sodConflictRuleGateway.list,
  });
  const { data: roles, isLoading: loadingRoles } = useQuery({ queryKey: ["roles"], queryFn: rolesGateway.list });
  const { data: posts, isLoading: loadingPosts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!rules) return undefined;
    return {
      rules: rules.map((rule) => ({
        id: rule.id,
        targetType: rule.targetType,
        targetId: rule.targetId,
        process: rule.process,
        proposeAction: rule.proposeAction,
        approveAction: rule.approveAction,
        status: rule.status,
      })),
    };
  }, [rules]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { rules: [] },
    values: hydratedValues,
  });

  const saveMutation = useMutation({
    mutationFn: async (values: FormValues) => {
      const originalById = new Map((rules ?? []).map((r) => [r.id, r]));
      const keptIds = new Set(values.rules.filter((r) => r.id).map((r) => r.id!));

      const upserts = values.rules.map((rule) => {
        const payload: Omit<SodConflictRule, "id"> = {
          targetType: rule.targetType,
          targetId: rule.targetId,
          process: rule.process.trim(),
          proposeAction: rule.proposeAction.trim(),
          approveAction: rule.approveAction.trim(),
          status: rule.status,
        };
        if (!rule.id) return sodConflictRuleGateway.create(payload);

        const original = originalById.get(rule.id);
        const changed =
          !original ||
          original.targetType !== payload.targetType ||
          original.targetId !== payload.targetId ||
          original.process !== payload.process ||
          original.proposeAction !== payload.proposeAction ||
          original.approveAction !== payload.approveAction ||
          original.status !== payload.status;
        return changed ? sodConflictRuleGateway.update(rule.id, payload) : Promise.resolve();
      });

      const removals = (rules ?? [])
        .filter((r) => !keptIds.has(r.id))
        .map((r) => sodConflictRuleGateway.remove(r.id));

      await Promise.all([...upserts, ...removals]);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sodConflictRules"] });
      toast.success("Conflict rules saved");
    },
  });

  function addRule() {
    form.setValue("rules", [...form.getValues("rules"), emptyRule()], { shouldDirty: true });
  }

  const isLoading = loadingRules || loadingRoles || loadingPosts;

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Segregation-of-Duties Conflict Rules"
        description="Role/Post/action conflict-pair setup — F01-007."
        actions={<Button type="button" onClick={addRule}>Add Rule</Button>}
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit((values) => saveMutation.mutateAsync(values))} className="flex flex-col gap-6">
          <FormField
            control={form.control}
            name="rules"
            render={({ field }) => (
              <FormItem>
                {field.value.length === 0 ? (
                  <EmptyState
                    title="No conflict rules configured"
                    description="Add a rule to block a Role or Post from performing both sides of a propose/approve action pair."
                    action={
                      <Button type="button" variant="outline" onClick={addRule}>
                        Add Rule
                      </Button>
                    }
                  />
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-28">Target Type</TableHead>
                          <TableHead className="w-56">Role / Post</TableHead>
                          <TableHead>Process</TableHead>
                          <TableHead>Propose Action</TableHead>
                          <TableHead>Approve Action</TableHead>
                          <TableHead className="w-32">Status</TableHead>
                          <TableHead className="w-12"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {field.value.map((row, index) => {
                          const errors = form.formState.errors.rules?.[index];
                          const targetOptions =
                            row.targetType === "role"
                              ? (roles ?? []).filter((r) => r.status === "active" || r.id === row.targetId)
                              : (posts ?? []).filter((p) => p.status === "active" || p.id === row.targetId);

                          function updateRow(patch: Partial<RuleFormValue>) {
                            const next = [...field.value];
                            next[index] = { ...row, ...patch };
                            field.onChange(next);
                          }

                          return (
                            <TableRow key={index}>
                              <TableCell className="align-top">
                                <Select
                                  value={row.targetType}
                                  onValueChange={(value) => updateRow({ targetType: value as "role" | "post", targetId: "" })}
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="role">Role</SelectItem>
                                    <SelectItem value="post">Post</SelectItem>
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="align-top">
                                <Select value={row.targetId} onValueChange={(value) => updateRow({ targetId: value })}>
                                  <SelectTrigger className="w-full">
                                    <SelectValue placeholder={`Select a ${row.targetType === "role" ? "Role" : "Post"}`} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {targetOptions.map((option) => (
                                      <SelectItem key={option.id} value={option.id}>
                                        {"name" in option ? option.name : option.title}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {errors?.targetId?.message ? (
                                  <p className="mt-1 text-xs text-destructive">{errors.targetId.message}</p>
                                ) : null}
                              </TableCell>
                              <TableCell className="align-top">
                                <Input
                                  value={row.process}
                                  onChange={(event) => updateRow({ process: event.target.value })}
                                  placeholder="e.g. Refund Processing"
                                />
                                {errors?.process?.message ? (
                                  <p className="mt-1 text-xs text-destructive">{errors.process.message}</p>
                                ) : null}
                              </TableCell>
                              <TableCell className="align-top">
                                <Input
                                  value={row.proposeAction}
                                  onChange={(event) => updateRow({ proposeAction: event.target.value })}
                                  placeholder="e.g. Calculate Refund"
                                />
                                {errors?.proposeAction?.message ? (
                                  <p className="mt-1 text-xs text-destructive">{errors.proposeAction.message}</p>
                                ) : null}
                              </TableCell>
                              <TableCell className="align-top">
                                <Input
                                  value={row.approveAction}
                                  onChange={(event) => updateRow({ approveAction: event.target.value })}
                                  placeholder="e.g. Approve Refund"
                                />
                                {errors?.approveAction?.message ? (
                                  <p className="mt-1 text-xs text-destructive">{errors.approveAction.message}</p>
                                ) : null}
                              </TableCell>
                              <TableCell className="align-top">
                                <Select
                                  value={row.status}
                                  onValueChange={(value) => updateRow({ status: value as "active" | "inactive" })}
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="inactive">Inactive</SelectItem>
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="align-top">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label="Remove rule"
                                  onClick={() => field.onChange(field.value.filter((_, i) => i !== index))}
                                >
                                  <Trash2 className="text-destructive" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
                {form.formState.errors.rules?.message ? (
                  <p className="text-sm text-destructive">{form.formState.errors.rules.message}</p>
                ) : null}
              </FormItem>
            )}
          />

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Saving…" : "Save Rules"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
