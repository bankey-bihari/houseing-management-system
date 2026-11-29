import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CheckCircle2,
  Globe,
  History,
  Inbox,
  Mail,
  MessageSquare,
  Plus,
  ShieldOff,
  XCircle,
} from "lucide-react";

import { usePermission, useCanAct } from "@/auth/usePermission";
import { useIdentity } from "@/auth/IdentityProvider";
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
import type { NotificationChannel, NotificationEvent, NotificationTemplate } from "@/domain/types";
import { currentVersionsOf, notificationTemplatesGateway, type TemplateValidation } from "../mocks/gateway";
import { EVENT_TOKENS, NOTIFICATION_EVENTS } from "../mocks/fixtures";

const CHANNEL_META: Record<NotificationChannel, { label: string; icon: typeof Mail }> = {
  sms: { label: "SMS", icon: MessageSquare },
  email: { label: "Email", icon: Mail },
  portal: { label: "Portal", icon: Globe },
};

const STATUS_BADGE: Record<NotificationTemplate["status"], "secondary" | "create" | "outline"> = {
  draft: "secondary",
  active: "create",
  inactive: "outline",
};

function eventLabel(event: string): string {
  return event
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

const templateSchema = z
  .object({
    channel: z.enum(["sms", "email", "portal"]),
    event: z.enum(["booking-confirmed", "payment-received", "balance-due-reminder", "booking-cancelled", "registration-scheduled"]),
    subject: z.string().trim().optional(),
    body: z.string().trim().min(1, "Body is required"),
  })
  .superRefine((val, ctx) => {
    if ((val.channel === "email" || val.channel === "portal") && !val.subject?.trim()) {
      ctx.addIssue({ code: "custom", path: ["subject"], message: "Subject is required for email/portal templates." });
    }
  });

type TemplateFormInput = z.infer<typeof templateSchema>;

/** F02-003 — Notification Templates: SMS/email/portal wording per event, draft → validate → activate workflow, per-channel+event version history. */
export function NotificationTemplateEditor() {
  const permission = usePermission("02");
  const canAct = useCanAct("02");
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const [channelFilter, setChannelFilter] = useState<"all" | NotificationChannel>("all");
  const [eventFilter, setEventFilter] = useState<"all" | NotificationEvent>("all");
  const [search, setSearch] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NotificationTemplate | null>(null);
  const [historyLineageId, setHistoryLineageId] = useState<string | null>(null);
  const [validation, setValidation] = useState<Record<string, TemplateValidation>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["notificationTemplates"],
    queryFn: notificationTemplatesGateway.list,
  });

  const currentRows = useMemo(() => currentVersionsOf(data ?? []), [data]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return currentRows.filter((t) => {
      if (channelFilter !== "all" && t.channel !== channelFilter) return false;
      if (eventFilter !== "all" && t.event !== eventFilter) return false;
      if (!query) return true;
      return (
        eventLabel(t.event).toLowerCase().includes(query) ||
        (t.subject ?? "").toLowerCase().includes(query) ||
        t.body.toLowerCase().includes(query)
      );
    });
  }, [currentRows, channelFilter, eventFilter, search]);

  const historyRows = useMemo(
    () => (data ?? []).filter((t) => t.lineageId === historyLineageId).sort((a, b) => b.version - a.version),
    [data, historyLineageId],
  );

  function clearValidation(id: string) {
    setValidation((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  const createMutation = useMutation({
    mutationFn: (values: TemplateFormInput) =>
      notificationTemplatesGateway.createDraft(
        { channel: values.channel, event: values.event, subject: values.subject, body: values.body },
        identity.label,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
      toast.success("Draft template created");
      setEditorOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const saveDraftMutation = useMutation({
    mutationFn: (values: TemplateFormInput & { id: string }) =>
      notificationTemplatesGateway.saveDraft(values.id, { subject: values.subject, body: values.body }, identity.label),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
      clearValidation(updated.id);
      toast.success("Draft saved");
      setEditorOpen(false);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const newVersionMutation = useMutation({
    mutationFn: (lineageId: string) => notificationTemplatesGateway.newVersion(lineageId, identity.label),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
      setEditingTemplate(created);
      setEditorOpen(true);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const validateMutation = useMutation({
    mutationFn: (id: string) => notificationTemplatesGateway.validate(id),
    onSuccess: (result, id) => {
      setValidation((prev) => ({ ...prev, [id]: result }));
      if (result.valid) toast.success("Template is valid");
      else toast.error(result.errors.join(" "));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const activateMutation = useMutation({
    mutationFn: (id: string) => notificationTemplatesGateway.activate(id, identity.label),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
      clearValidation(updated.id);
      toast.success(`${eventLabel(updated.event)} (${CHANNEL_META[updated.channel].label}) activated`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => notificationTemplatesGateway.deactivate(id, identity.label),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["notificationTemplates"] });
      toast.success(`${eventLabel(updated.event)} (${CHANNEL_META[updated.channel].label}) deactivated`);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  function openCreateDialog() {
    setEditingTemplate(null);
    setEditorOpen(true);
  }

  function openEditOrNewVersion(t: NotificationTemplate) {
    if (t.status === "draft") {
      setEditingTemplate(t);
      setEditorOpen(true);
    } else {
      newVersionMutation.mutate(t.lineageId);
    }
  }

  function handleDialogSubmit(values: TemplateFormInput) {
    if (editingTemplate) {
      saveDraftMutation.mutate({ ...values, id: editingTemplate.id });
    } else {
      createMutation.mutate(values);
    }
  }

  if (permission === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={ShieldOff}
          title="No access to Master Data & System Configuration"
          description="Your current identity doesn't have access to notification templates."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Notification Templates"
        description="SMS, email, and portal wording by event — F02-003."
        actions={
          <div className="flex items-center gap-2">
            <Select value={channelFilter} onValueChange={(v) => setChannelFilter(v as typeof channelFilter)}>
              <SelectTrigger className="w-[140px]" aria-label="Channel filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All channels</SelectItem>
                {(Object.keys(CHANNEL_META) as NotificationChannel[]).map((c) => (
                  <SelectItem key={c} value={c}>
                    {CHANNEL_META[c].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={eventFilter} onValueChange={(v) => setEventFilter(v as typeof eventFilter)}>
              <SelectTrigger className="w-[190px]" aria-label="Event filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {NOTIFICATION_EVENTS.map((e) => (
                  <SelectItem key={e} value={e}>
                    {eventLabel(e)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canAct ? (
              <Button size="sm" onClick={openCreateDialog}>
                <Plus className="size-4" />
                Add template
              </Button>
            ) : null}
          </div>
        }
      />

      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search by event, subject, or body"
        aria-label="Search notification templates"
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : filteredRows.length === 0 ? (
        <EmptyState icon={Inbox} title="No templates found" description="No templates match your filters." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Channel</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Subject / Body</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Status</TableHead>
              {canAct ? <TableHead className="text-right">Actions</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRows.map((t) => {
              const ChannelIcon = CHANNEL_META[t.channel].icon;
              const result = validation[t.id];
              return (
                <TableRow key={t.id}>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5">
                      <ChannelIcon className="size-4 text-muted-foreground" />
                      {CHANNEL_META[t.channel].label}
                    </span>
                  </TableCell>
                  <TableCell className="font-medium">{eventLabel(t.event)}</TableCell>
                  <TableCell className="max-w-xs">
                    {t.subject ? <p className="truncate font-medium">{t.subject}</p> : null}
                    <p className="truncate text-sm text-muted-foreground">{t.body}</p>
                  </TableCell>
                  <TableCell className="text-muted-foreground">v{t.version}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={STATUS_BADGE[t.status]} className="capitalize">
                        {t.status}
                      </Badge>
                      {result ? (
                        result.valid ? (
                          <CheckCircle2 className="size-4 text-badge-approve" aria-label="Valid" />
                        ) : (
                          <XCircle className="size-4 text-destructive" aria-label="Invalid" />
                        )
                      ) : null}
                    </div>
                  </TableCell>
                  {canAct ? (
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setHistoryLineageId(t.lineageId)}>
                          <History className="size-4" />
                          History
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openEditOrNewVersion(t)}>
                          {t.status === "draft" ? "Edit" : "New version"}
                        </Button>
                        {t.status === "draft" ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => validateMutation.mutate(t.id)}
                              disabled={validateMutation.isPending}
                            >
                              Validate
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => activateMutation.mutate(t.id)}
                              disabled={!result?.valid || activateMutation.isPending}
                            >
                              Activate
                            </Button>
                          </>
                        ) : null}
                        {t.status === "active" ? (
                          <Button variant="outline" size="sm" onClick={() => deactivateMutation.mutate(t.id)}>
                            Deactivate
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <Dialog open={historyLineageId !== null} onOpenChange={(open) => !open && setHistoryLineageId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Version history</DialogTitle>
            <DialogDescription>
              {historyRows[0] ? `${eventLabel(historyRows[0].event)} — ${CHANNEL_META[historyRows[0].channel].label}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {historyRows.map((t) => (
              <div key={t.id} className="rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Version {t.version}</span>
                  <Badge variant={STATUS_BADGE[t.status]} className="capitalize">
                    {t.status}
                  </Badge>
                </div>
                {t.subject ? <p className="mt-1 font-medium">{t.subject}</p> : null}
                <p className="mt-1 text-muted-foreground">{t.body}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {t.updatedBy} · {new Date(t.updatedAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setHistoryLineageId(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TemplateDialog
        open={editorOpen}
        onOpenChange={(open) => {
          setEditorOpen(open);
          if (!open) setEditingTemplate(null);
        }}
        editingTemplate={editingTemplate}
        onSubmit={handleDialogSubmit}
        submitting={createMutation.isPending || saveDraftMutation.isPending}
      />
    </PageContainer>
  );
}

interface TemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTemplate: NotificationTemplate | null;
  onSubmit: (values: TemplateFormInput) => void;
  submitting: boolean;
}

/** F02-003 — create-draft / edit-draft dialog. Channel+event are fixed once a lineage exists (editing an active/inactive row instead spins off a new draft version upstream); token chips insert `{{token}}` into Body at the cursor. */
function TemplateDialog({ open, onOpenChange, editingTemplate, onSubmit, submitting }: TemplateDialogProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const form = useForm<TemplateFormInput>({
    resolver: zodResolver(templateSchema),
    defaultValues: { channel: "sms", event: NOTIFICATION_EVENTS[0], subject: "", body: "" },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      channel: editingTemplate?.channel ?? "sms",
      event: editingTemplate?.event ?? NOTIFICATION_EVENTS[0],
      subject: editingTemplate?.subject ?? "",
      body: editingTemplate?.body ?? "",
    });
  }, [open, editingTemplate, form]);

  const channel = form.watch("channel");
  const event = form.watch("event");
  const tokens = EVENT_TOKENS[event] ?? [];
  const showSubject = channel === "email" || channel === "portal";

  function insertToken(token: string) {
    const placeholder = `{{${token}}}`;
    const el = textareaRef.current;
    const current = form.getValues("body");
    if (!el) {
      form.setValue("body", `${current}${placeholder}`, { shouldValidate: true, shouldDirty: true });
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = `${current.slice(0, start)}${placeholder}${current.slice(end)}`;
    form.setValue("body", next, { shouldValidate: true, shouldDirty: true });
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + placeholder.length;
      el.setSelectionRange(pos, pos);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingTemplate ? "Edit draft template" : "Add template"}</DialogTitle>
          <DialogDescription>Channel, event, subject, body with placeholder tokens — F02-003.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            {editingTemplate ? (
              <div className="flex items-center gap-2 text-sm">
                <Badge variant="outline">{CHANNEL_META[editingTemplate.channel].label}</Badge>
                <span className="text-muted-foreground">{eventLabel(editingTemplate.event)}</span>
              </div>
            ) : (
              <>
                <FormField
                  control={form.control}
                  name="channel"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Channel</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {(Object.keys(CHANNEL_META) as NotificationChannel[]).map((c) => (
                            <SelectItem key={c} value={c}>
                              {CHANNEL_META[c].label}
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
                  name="event"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {NOTIFICATION_EVENTS.map((e) => (
                            <SelectItem key={e} value={e}>
                              {eventLabel(e)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </>
            )}
            {showSubject ? (
              <FormField
                control={form.control}
                name="subject"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Subject</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. Booking Confirmed — {{bookingId}}" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            <div className="flex flex-wrap gap-1.5">
              {tokens.map((token) => (
                <Button
                  key={token}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-6 rounded-full px-2 text-xs"
                  onClick={() => insertToken(token)}
                >
                  {`{{${token}}}`}
                </Button>
              ))}
            </div>
            <FormField
              control={form.control}
              name="body"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Body</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      ref={(el) => {
                        field.ref(el);
                        textareaRef.current = el;
                      }}
                      rows={5}
                      placeholder="Template body — click a token above to insert it"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {editingTemplate ? "Save draft" : "Create draft"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
