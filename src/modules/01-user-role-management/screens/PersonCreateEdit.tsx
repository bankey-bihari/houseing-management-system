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
import { personsGateway } from "../mocks/gateway";
import type { Person } from "@/domain/types";

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  employeeRef: z.string().optional(),
  mobile: z.string().min(1, "Mobile is required"),
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  status: z.enum(["active", "inactive"]),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_DEFAULTS: FormValues = {
  name: "",
  employeeRef: "",
  mobile: "",
  email: "",
  status: "active",
};

const REGISTER_PATH = "/console/user-role-management";

/** F01-001 — Person Master & Person–Post Mapping: Person create/edit form. */
export function PersonCreateEdit() {
  const { personId } = useParams<{ personId: string }>();
  const isEditMode = Boolean(personId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: person, isLoading } = useQuery({
    queryKey: ["persons", personId],
    queryFn: () => personsGateway.get(personId!),
    enabled: isEditMode,
  });

  const hydratedValues = useMemo<FormValues | undefined>(() => {
    if (!person) return undefined;
    return {
      name: person.name,
      employeeRef: person.employeeRef ?? "",
      mobile: person.mobile,
      email: person.email,
      status: person.status,
    };
  }, [person]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_DEFAULTS,
    values: hydratedValues,
  });

  const createMutation = useMutation({
    mutationFn: (input: Omit<Person, "id">) => personsGateway.create(input),
  });

  const updateMutation = useMutation({
    mutationFn: (patch: Partial<Person>) => personsGateway.update(personId!, patch),
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;

  async function onSubmit(values: FormValues) {
    const payload: Omit<Person, "id"> = {
      name: values.name,
      employeeRef: values.employeeRef ? values.employeeRef : undefined,
      mobile: values.mobile,
      email: values.email,
      status: values.status,
    };

    if (isEditMode) {
      await updateMutation.mutateAsync(payload);
    } else {
      await createMutation.mutateAsync(payload);
    }

    await queryClient.invalidateQueries({ queryKey: ["persons"] });
    toast.success(isEditMode ? "Person updated" : "Person created");
    navigate(REGISTER_PATH);
  }

  if (isEditMode && isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-64 w-full" />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEditMode ? "Edit Person" : "New Person"}
        description="Maintain staff identity and contact details — F01-001."
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Person Details</CardTitle>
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
                name="employeeRef"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Employee Ref</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="mobile"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Mobile</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} />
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

          <div className="flex items-center justify-end gap-2 border-t border-border pt-6">
            <Button type="button" variant="outline" onClick={() => navigate(REGISTER_PATH)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save Person"}
            </Button>
          </div>
        </form>
      </Form>
    </PageContainer>
  );
}
