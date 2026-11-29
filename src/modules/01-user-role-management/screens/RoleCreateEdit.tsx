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
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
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
import { rolesGateway } from "../mocks/gateway";
import { MODULE_IDS, MODULE_META } from "@/auth/permissions.config";
import type { Role } from "@/domain/types";

// "—" is a form-only value meaning "no access"; it's stripped from the
// payload on submit since Role.permissions only carries granted modules.
const BADGE_LEVELS = ["F", "C", "A", "V", "—"] as const;
type BadgeLevel = (typeof BADGE_LEVELS)[number];

const BADGE_LABELS: Record<BadgeLevel, string> = {
  F: "Full",
  C: "Create/Process",
  A: "Approve",
  V: "View",
  "—": "No Access",
};

const formSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    status: z.enum(["active", "inactive"]),
    permissions: z
      .array(z.object({ moduleId: z.string(), badge: z.enum(BADGE_LEVELS) }))
      .length(MODULE_IDS.length),
  })
  .refine((values) => values.status !== "active" || values.permissions.some((p) => p.badge !== "—"), {
    message: "At least one module permission is required to activate a Role",
    path: ["permissions"],
  });

type FormValues = z.infer<typeof formSchema>;

function emptyPermissions(): FormValues["permissions"] {
  return MODULE_IDS.map((moduleId) => ({ moduleId, badge: "—" as BadgeLevel }));
}

const EMPTY_DEFAULTS: FormValues = {
  name: "",
  status: "active",
  permissions: emptyPermissions(),
};

const REGISTER_PATH = "/console/user-role-management/roles";

/** F01-002 — Roles & Permission Sets: Role create/edit form with module/action permission matrix. */
export function RoleCreateEdit() {
  const { roleId } = useParams<{ roleId: string }>();
  const isEditMode = Boolean(roleId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: role, isLoading: loadingRole } = useQuery({
    queryKey: ["roles", roleId],
    queryFn: () => rolesGateway.get(roleId!),
    enabled: isEditMode,
  });
  const { data: roles, isLoading: loadingRoles } = useQuery({ queryKey: ["roles"], queryFn: rolesGateway.list });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (isEditMode && !role) return undefined;
    return {
      name: role?.name ?? "",
      status: role?.status ?? "active",
      permissions: MODULE_IDS.map((moduleId) => ({
        moduleId,
        badge: role?.permissions.find((p) => p.moduleId === moduleId)?.badge ?? "—",
      })),
    };
  }, [role, isEditMode]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const status = form.watch("status");

  const createMutation = useMutation({
    mutationFn: (input: Omit<Role, "id">) => rolesGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Role>) => rolesGateway.update(roleId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  function toPayload(values: FormValues): Omit<Role, "id"> {
    return {
      name: values.name,
      status: values.status,
      permissions: values.permissions
        .filter((p) => p.badge !== "—")
        .map((p) => ({ moduleId: p.moduleId, badge: p.badge as "F" | "C" | "A" | "V" })),
    };
  }

  async function onSubmit(values: FormValues) {
    const nameTaken = roles?.some((r) => r.name.toLowerCase() === values.name.toLowerCase() && r.id !== roleId);
    if (nameTaken) {
      form.setError("name", { message: "This Role name is already in use" });
      return;
    }

    const payload = toPayload(values);

    if (isEditMode) {
      await updateMutation.mutateAsync(payload);
    } else {
      await createMutation.mutateAsync(payload);
    }

    await queryClient.invalidateQueries({ queryKey: ["roles"] });
    toast.success(isEditMode ? "Role updated" : "Role created");
    navigate(REGISTER_PATH);
  }

  async function handleActivate() {
    const values = form.getValues();
    if (!values.permissions.some((p) => p.badge !== "—")) {
      form.setError("permissions", {
        message: "At least one module permission is required to activate a Role",
      });
      return;
    }
    form.setValue("status", "active", { shouldDirty: true, shouldValidate: true });
    form.clearErrors("permissions");
  }

  if ((isEditMode && (loadingRole || !hydratedValues)) || loadingRoles) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Role" : "New Role"}
        description="Role name, status, and module/action permission matrix — F01-002."
        actions={
          status === "inactive" ? (
            <Button type="button" variant="outline" onClick={handleActivate}>
              Activate
            </Button>
          ) : undefined
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Role Details</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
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
                    <Select
                      value={field.value}
                      // Radix's hidden native-select bubble can fire onValueChange("")
                      // when the controlled value changes programmatically (async
                      // hydration from the loaded Role) rather than via user click —
                      // "" is never a real SelectItem here, so it's always spurious.
                      onValueChange={(value) => value && field.onChange(value)}
                    >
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
              <CardTitle>Module / Action Permission Matrix</CardTitle>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="permissions"
                render={({ field }) => (
                  <FormItem>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Module</TableHead>
                            {BADGE_LEVELS.map((level) => (
                              <TableHead key={level} className="text-center">
                                {level}
                                <span className="block text-xs font-normal text-muted-foreground">
                                  {BADGE_LABELS[level]}
                                </span>
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {field.value.map((row, index) => (
                            <TableRow key={row.moduleId}>
                              <TableCell className="font-medium">
                                {MODULE_META[row.moduleId as keyof typeof MODULE_META].name}
                              </TableCell>
                              <TableCell colSpan={BADGE_LEVELS.length} className="p-0">
                                <RadioGroup
                                  className="grid grid-cols-5"
                                  value={row.badge}
                                  onValueChange={(value) => {
                                    const next = [...field.value];
                                    next[index] = { ...row, badge: value as BadgeLevel };
                                    field.onChange(next);
                                  }}
                                >
                                  {BADGE_LEVELS.map((level) => (
                                    <div key={level} className="flex justify-center py-3">
                                      <RadioGroupItem
                                        value={level}
                                        aria-label={`${MODULE_META[row.moduleId as keyof typeof MODULE_META].name} — ${BADGE_LABELS[level]}`}
                                      />
                                    </div>
                                  ))}
                                </RadioGroup>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <FormMessage />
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
              {isSaving ? "Saving…" : "Save Role"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
