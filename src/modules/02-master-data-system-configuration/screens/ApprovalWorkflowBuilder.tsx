import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, ArrowDown, ArrowUp, Plus, ShieldOff, Trash2 } from "lucide-react";

import { useIdentity } from "@/auth/IdentityProvider";
import { usePermission, useCanAct } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import type { ApprovalActionType, ApprovalProcessType } from "@/domain/types";
import { approvalWorkflowsGateway } from "../mocks/gateway";
import { postsGateway } from "@/modules/01-user-role-management/mocks/gateway";

const REGISTER_PATH = "/console/master-data/workflows";

const PROCESS_TYPE_META: Record<ApprovalProcessType, string> = {
  "project-publish": "Project Publish",
  "application-booking": "Application / Booking",
  "notification-publish": "Notification Publish",
  "unit-change-request": "Unit Change Request",
  cancellation: "Cancellation",
  noc: "Bank Loan / NOC",
};

const PROCESS_TYPES = Object.keys(PROCESS_TYPE_META) as ApprovalProcessType[];

const ACTION_OPTIONS: ApprovalActionType[] = [
  "Approve",
  "Reject",
  "Send Back",
  "Hold",
  "Reassign",
  "Delegate",
  "Request Clarification",
];

const levelSchema = z.object({
  postIds: z.array(z.string()).min(1, "At least one eligible Post is required"),
});

const formSchema = z.object({
  processType: z.enum(["project-publish", "application-booking", "notification-publish", "unit-change-request", "cancellation", "noc"]),
  levels: z.array(levelSchema).min(1, "At least one approval level is required"),
  actions: z.array(z.enum(["Approve", "Reject", "Send Back", "Hold", "Reassign", "Delegate", "Request Clarification"])).min(
    1,
    "At least one allowed action is required",
  ),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  processType: "project-publish",
  levels: [{ postIds: [] }],
  actions: [],
};

/** F02-004 — Approval Workflow Builder: pick a process type, add/order levels, map eligible Posts per level, define the shared action set, save as draft or save & activate. */
export function ApprovalWorkflowBuilder() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { identity } = useIdentity();
  const permission = usePermission("02");
  const canAct = useCanAct("02");

  const { data: posts, isLoading: loadingPosts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });

  const eligiblePosts = useMemo(
    () => (posts ?? []).filter((p) => p.approvalLevelEligible && p.status === "active"),
    [posts],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
  });

  const { fields, append, remove, swap } = useFieldArray({ control: form.control, name: "levels" });

  const createMutation = useMutation({
    mutationFn: (values: FormValues) =>
      approvalWorkflowsGateway.create(
        {
          processType: values.processType,
          levels: values.levels.map((lvl, index) => ({ level: index + 1, postIds: lvl.postIds })),
          actions: values.actions,
        },
        identity.label,
      ),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => approvalWorkflowsGateway.activate(id, identity.label),
  });

  async function onSaveDraft(values: FormValues) {
    try {
      await createMutation.mutateAsync(values);
      await queryClient.invalidateQueries({ queryKey: ["approvalWorkflows"] });
      toast.success("Workflow saved as draft");
      navigate(REGISTER_PATH);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  async function onSaveAndActivate(values: FormValues) {
    try {
      const created = await createMutation.mutateAsync(values);
      await activateMutation.mutateAsync(created.id);
      await queryClient.invalidateQueries({ queryKey: ["approvalWorkflows"] });
      toast.success(`${PROCESS_TYPE_META[values.processType]} workflow activated`);
      navigate(REGISTER_PATH);
    } catch (error) {
      toast.error((error as Error).message);
    }
  }

  const isSaving = createMutation.isPending || activateMutation.isPending;

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Master Data & System Configuration"
          description="Your current identity doesn't have access to approval workflows."
        />
      </PageContainer>
    );
  }

  if (!canAct) {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="Workflow builder not available"
          description="Only an authorised administrator can configure approval workflows."
          action={
            <Button asChild variant="outline">
              <Link to={REGISTER_PATH}>Back to Workflow Register</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <Button asChild variant="ghost" size="sm" className="w-fit">
        <Link to={REGISTER_PATH}>
          <ArrowLeft className="size-4" />
          Back to Workflow Register
        </Link>
      </Button>

      <PageHeader title="New Approval Workflow" description="Process type, ordered levels, Post mapping, action set — F02-004." />

      <Form {...form}>
        <form className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Process type</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="processType"
                render={({ field }) => (
                  <FormItem>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-[280px]">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PROCESS_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {PROCESS_TYPE_META[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Approval levels</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadingPosts ? (
                <Skeleton className="h-24 w-full" />
              ) : eligiblePosts.length === 0 ? (
                <EmptyState
                  title="No approval-eligible Posts"
                  description="Mark at least one Post as approval-eligible in Module 01 before configuring a workflow."
                />
              ) : (
                fields.map((levelField, index) => (
                  <div key={levelField.id} className="rounded-md border p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-medium">Level {index + 1}</p>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          disabled={index === 0}
                          onClick={() => swap(index, index - 1)}
                          aria-label={`Move level ${index + 1} up`}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          disabled={index === fields.length - 1}
                          onClick={() => swap(index, index + 1)}
                          aria-label={`Move level ${index + 1} down`}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-7"
                          disabled={fields.length === 1}
                          onClick={() => remove(index)}
                          aria-label={`Remove level ${index + 1}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    <FormField
                      control={form.control}
                      name={`levels.${index}.postIds`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs text-muted-foreground">Eligible Posts</FormLabel>
                          <div className="flex flex-wrap gap-x-4 gap-y-2">
                            {eligiblePosts.map((post) => (
                              <label key={post.id} className="flex items-center gap-2 text-sm">
                                <Checkbox
                                  checked={field.value.includes(post.id)}
                                  onCheckedChange={(checked) =>
                                    field.onChange(
                                      checked ? [...field.value, post.id] : field.value.filter((id) => id !== post.id),
                                    )
                                  }
                                />
                                {post.title}
                              </label>
                            ))}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ))
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => append({ postIds: [] })}>
                <Plus className="size-4" />
                Add level
              </Button>
              {form.formState.errors.levels?.message ? (
                <p className="text-sm text-destructive">{form.formState.errors.levels.message}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Allowed actions</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="actions"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex flex-wrap gap-x-4 gap-y-2">
                      {ACTION_OPTIONS.map((action) => (
                        <label key={action} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={field.value.includes(action)}
                            onCheckedChange={(checked) =>
                              field.onChange(checked ? [...field.value, action] : field.value.filter((a) => a !== action))
                            }
                          />
                          {action}
                        </label>
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={form.handleSubmit(onSaveDraft)} disabled={isSaving}>
              Save as draft
            </Button>
            <Button type="button" onClick={form.handleSubmit(onSaveAndActivate)} disabled={isSaving}>
              Save &amp; activate
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
