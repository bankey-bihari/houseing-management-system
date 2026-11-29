import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { KeyRound } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/components/ui/form";
import { delay, LATENCY } from "@/mocks/delay";

const passwordPolicy = z
  .string()
  .min(8, "At least 8 characters")
  .max(64, "At most 64 characters")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[0-9]/, "Include a number")
  .regex(/[^A-Za-z0-9]/, "Include a special character");

const formSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordPolicy,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: "New password must be different from the current password",
    path: ["newPassword"],
  });

type FormValues = z.infer<typeof formSchema>;

const DEFAULT_VALUES: FormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/**
 * F01-004 — officer password change. Renders outside both shells (standalone
 * route, same pattern as StaffLoginPage), since a forced or self-service
 * password change happens before/around session establishment, not inside
 * the console chrome.
 * Mock only — no real credential store, so the current-password field is not
 * verified against a backend; policy (length/complexity) is enforced by Zod
 * (docs/07-BUILD-SEQUENCE.md).
 */
export function PasswordChangePage() {
  const navigate = useNavigate();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const changePasswordMutation = useMutation({
    mutationFn: async (_values: FormValues) => {
      await delay(LATENCY.write);
    },
  });

  async function onSubmit(values: FormValues) {
    try {
      await changePasswordMutation.mutateAsync(values);
      toast.success("Password changed — please sign in again");
      form.reset();
      navigate("/staff/login");
    } catch {
      toast.error("Could not change password. Please try again.");
    }
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-muted p-6">
      <Card className="w-full max-w-sm border-border shadow-lg">
        <CardHeader>
          <div className="flex size-10 items-center justify-center rounded-lg bg-foreground text-background">
            <KeyRound className="size-5" />
          </div>
          <CardTitle className="mt-2">Change Password</CardTitle>
          <CardDescription>Update your BDA staff account password.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
              <FormField
                control={form.control}
                name="currentPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormDescription>
                      8+ characters, with uppercase, lowercase, a number, and a special character.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm new password</FormLabel>
                    <FormControl>
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" disabled={changePasswordMutation.isPending}>
                {changePasswordMutation.isPending ? "Changing…" : "Change Password"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Mock only — the current password is not verified against a backend (prototype).
              </p>
            </form>
          </Form>
        </CardContent>
      </Card>
      <Link
        to="/staff/login"
        className="absolute bottom-6 text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← Back to sign-in
      </Link>
    </div>
  );
}
