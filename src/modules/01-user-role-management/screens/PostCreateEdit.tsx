import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import { postsGateway, rolesGateway } from "../mocks/gateway";
import { wouldCreateManagerCycle } from "@/domain/calculations";
import type { Post } from "@/domain/types";

// "" = not yet selected, keeps the Selects controlled from first render.
const formSchema = z
  .object({
    code: z.string().min(1, "Code is required"),
    title: z.string().min(1, "Title is required"),
    orgUnit: z.string().min(1, "Organisation unit is required"),
    roleId: z.string(),
    managerPostId: z.string(),
    approvalLevelEligible: z.boolean(),
    status: z.enum(["active", "inactive"]),
  })
  .refine((values) => values.status !== "active" || values.roleId !== "", {
    message: "An active Role is required for an active Post",
    path: ["roleId"],
  });

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  code: "",
  title: "",
  orgUnit: "",
  roleId: "",
  managerPostId: "",
  approvalLevelEligible: false,
  status: "active",
};

const NONE = "none";
const REGISTER_PATH = "/console/user-role-management/posts";

/** F01-003 — Post Master, Post–Role & Post–Manager Mapping: Post create/edit form. */
export function PostCreateEdit() {
  const { postId } = useParams<{ postId: string }>();
  const isEditMode = Boolean(postId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: post, isLoading: loadingPost } = useQuery({
    queryKey: ["posts", postId],
    queryFn: () => postsGateway.get(postId!),
    enabled: isEditMode,
  });
  const { data: posts, isLoading: loadingPosts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });
  const { data: roles, isLoading: loadingRoles } = useQuery({ queryKey: ["roles"], queryFn: rolesGateway.list });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (isEditMode && !post) return undefined;
    return {
      code: post?.code ?? "",
      title: post?.title ?? "",
      orgUnit: post?.orgUnit ?? "",
      roleId: post?.roleId ?? "",
      managerPostId: post?.managerPostId ?? NONE,
      approvalLevelEligible: post?.approvalLevelEligible ?? false,
      status: post?.status ?? "active",
    };
  }, [post, isEditMode]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  // Business rule: Manager Post must be a different, active Post, and cannot
  // close a cycle in the reporting chain — so those options are simply not
  // offerable rather than caught after the fact.
  const managerOptions = useMemo(() => {
    if (!posts) return [];
    return posts.filter((p) => {
      if (p.status !== "active") return false;
      if (isEditMode && p.id === postId) return false;
      if (isEditMode && wouldCreateManagerCycle(posts, postId!, p.id)) return false;
      return true;
    });
  }, [posts, postId, isEditMode]);

  const createMutation = useMutation({
    mutationFn: (input: Omit<Post, "id">) => postsGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Post>) => postsGateway.update(postId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: FormValues) {
    const codeTaken = posts?.some((p) => p.code === values.code && p.id !== postId);
    if (codeTaken) {
      form.setError("code", { message: "This Post code is already in use" });
      return;
    }

    const payload: Omit<Post, "id"> = {
      code: values.code,
      title: values.title,
      orgUnit: values.orgUnit,
      roleId: values.roleId || undefined,
      managerPostId: values.managerPostId === NONE ? undefined : values.managerPostId,
      approvalLevelEligible: values.approvalLevelEligible,
      status: values.status,
    };

    if (isEditMode) {
      await updateMutation.mutateAsync(payload);
    } else {
      await createMutation.mutateAsync(payload);
    }

    await queryClient.invalidateQueries({ queryKey: ["posts"] });
    toast.success(isEditMode ? "Post updated" : "Post created");
    navigate(REGISTER_PATH);
  }

  if ((isEditMode && (loadingPost || !hydratedValues)) || loadingPosts || loadingRoles) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Post" : "New Post"}
        description="Post–Role assignment and manager hierarchy — F01-003."
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Post Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Code</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="orgUnit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Organisation Unit</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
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
              <CardTitle>Role & Reporting</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="roleId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a Role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {roles
                          ?.filter((r) => r.status === "active" || r.id === post?.roleId)
                          .map((r) => (
                            <SelectItem key={r.id} value={r.id}>
                              {r.name}
                              {r.status === "inactive" ? " (inactive)" : ""}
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
                name="managerPostId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Manager Post</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a Manager Post" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value={NONE}>— None —</SelectItem>
                        {managerOptions.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.code} — {p.title}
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
                name="approvalLevelEligible"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-2.5 sm:col-span-2">
                    <FormControl>
                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <div className="flex flex-col gap-1">
                      <FormLabel className="font-normal">
                        Eligible for approval-level routing
                      </FormLabel>
                      <p className="text-sm text-muted-foreground">
                        Makes this Post selectable as an approval level in F02-004's process configuration.
                      </p>
                    </div>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="button" variant="outline" onClick={() => navigate(REGISTER_PATH)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save Post"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
