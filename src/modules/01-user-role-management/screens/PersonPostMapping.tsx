import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRoundPlus, UserRoundX } from "lucide-react";
import { toast } from "sonner";

import { useCanAct } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Switch } from "@/shared/components/ui/switch";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { DatePicker } from "@/shared/components/ui/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { personPostMappingGateway, personsGateway, postsGateway } from "../mocks/gateway";
import type { PersonPostMapping as PersonPostMappingRow } from "@/domain/types";

function isMappingActive(mapping: PersonPostMappingRow): boolean {
  return !mapping.effectiveTo || new Date(mapping.effectiveTo) > new Date();
}

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** F01-001 — Person Master & Person–Post Mapping: Person–Post Mapping (Detail). */
export function PersonPostMapping() {
  const { personId } = useParams<{ personId: string }>();
  const queryClient = useQueryClient();
  const canAssign = useCanAct("01");

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignPostId, setAssignPostId] = useState<string>("");
  const [assignFrom, setAssignFrom] = useState<Date | undefined>(new Date());
  const [assignPrimary, setAssignPrimary] = useState(false);

  const { data: person, isLoading: isLoadingPerson } = useQuery({
    queryKey: ["persons", personId],
    queryFn: () => personsGateway.get(personId!),
    enabled: Boolean(personId),
  });

  const { data: posts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });

  const { data: mappings, isLoading: isLoadingMappings } = useQuery({
    queryKey: ["personPostMappings", personId],
    queryFn: () => personPostMappingGateway.listByPerson(personId!),
    enabled: Boolean(personId),
  });

  const postsById = useMemo(() => new Map(posts?.map((post) => [post.id, post])), [posts]);

  const mappedPostIds = useMemo(
    () => new Set((mappings ?? []).filter(isMappingActive).map((m) => m.postId)),
    [mappings],
  );
  const assignablePosts = useMemo(
    () => (posts ?? []).filter((post) => !mappedPostIds.has(post.id)),
    [posts, mappedPostIds],
  );

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<PersonPostMappingRow> }) =>
      personPostMappingGateway.update(id, patch),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["personPostMappings", personId] }),
  });

  const createMutation = useMutation({
    mutationFn: (input: Omit<PersonPostMappingRow, "id">) => personPostMappingGateway.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["personPostMappings", personId] });
      toast.success("Post assigned");
      setAssignOpen(false);
    },
  });

  function openAssignDialog() {
    setAssignPostId("");
    setAssignFrom(new Date());
    setAssignPrimary((mappings ?? []).filter(isMappingActive).length === 0);
    setAssignOpen(true);
  }

  async function handleAssign() {
    if (!personId || !assignPostId || !assignFrom) return;
    if (assignPrimary) {
      const others = (mappings ?? []).filter((m) => m.isPrimary);
      await Promise.all(others.map((m) => updateMutation.mutateAsync({ id: m.id, patch: { isPrimary: false } })));
    }
    await createMutation.mutateAsync({
      personId,
      postId: assignPostId,
      effectiveFrom: assignFrom.toISOString(),
      isPrimary: assignPrimary,
    });
  }

  async function handleSetPrimary(mapping: PersonPostMappingRow) {
    if (mapping.isPrimary) return;
    const others = (mappings ?? []).filter((m) => m.id !== mapping.id && m.isPrimary);
    await Promise.all(others.map((m) => updateMutation.mutateAsync({ id: m.id, patch: { isPrimary: false } })));
    await updateMutation.mutateAsync({ id: mapping.id, patch: { isPrimary: true } });
    toast.success("Primary post updated");
  }

  async function handleToggleActive(mapping: PersonPostMappingRow) {
    const active = isMappingActive(mapping);
    const patch: Partial<PersonPostMappingRow> = active
      ? { effectiveTo: new Date().toISOString() }
      : { effectiveTo: undefined };
    await updateMutation.mutateAsync({ id: mapping.id, patch });
    toast.success(active ? "Mapping ended" : "Mapping reactivated");
  }

  const isLoading = isLoadingPerson || isLoadingMappings;

  if (!isLoading && !person) {
    return (
      <PageContainer>
        <PageHeader title="Person–Post Mapping" />
        <EmptyState
          icon={UserRoundX}
          title="Person not found"
          description="This person record could not be located."
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Person–Post Mapping"
        description={person ? `Post assignments for ${person.name} — F01-001.` : "Post assignments — F01-001."}
        actions={
          canAssign ? (
            <Button onClick={openAssignDialog} disabled={!posts}>
              <UserRoundPlus />
              Assign Post
            </Button>
          ) : undefined
        }
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : mappings && mappings.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Post</TableHead>
              <TableHead>Org Unit</TableHead>
              <TableHead>Effective From</TableHead>
              <TableHead>Effective To</TableHead>
              <TableHead>Primary</TableHead>
              <TableHead>Active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {mappings.map((mapping) => {
              const post = postsById.get(mapping.postId);
              const active = isMappingActive(mapping);
              return (
                <TableRow key={mapping.id}>
                  <TableCell className="font-medium">{post?.title ?? mapping.postId}</TableCell>
                  <TableCell className="text-muted-foreground">{post?.orgUnit ?? "—"}</TableCell>
                  <TableCell>{formatDate(mapping.effectiveFrom)}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(mapping.effectiveTo)}</TableCell>
                  <TableCell>
                    <Checkbox
                      checked={mapping.isPrimary}
                      disabled={mapping.isPrimary || updateMutation.isPending}
                      onCheckedChange={() => handleSetPrimary(mapping)}
                      aria-label={`Mark ${post?.title ?? mapping.postId} as primary post`}
                    />
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={active}
                      disabled={updateMutation.isPending}
                      onCheckedChange={() => handleToggleActive(mapping)}
                      aria-label={`Toggle ${post?.title ?? mapping.postId} mapping active`}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <EmptyState
          icon={UserRoundX}
          title="No Post assignments"
          description="This person has not been mapped to any Post yet."
          action={canAssign ? <Button onClick={openAssignDialog}>Assign Post</Button> : undefined}
        />
      )}

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Post</DialogTitle>
            <DialogDescription>
              Map {person?.name ?? "this person"} to a Post — F01-001.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="assign-post">Post</Label>
              <Select value={assignPostId} onValueChange={setAssignPostId}>
                <SelectTrigger id="assign-post" className="w-full">
                  <SelectValue placeholder="Select a post" />
                </SelectTrigger>
                <SelectContent>
                  {assignablePosts.length === 0 ? (
                    <div className="px-2 py-1.5 text-sm text-muted-foreground">No unassigned posts available</div>
                  ) : (
                    assignablePosts.map((post) => (
                      <SelectItem key={post.id} value={post.id}>
                        {post.title}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="assign-from">Effective From</Label>
              <DatePicker id="assign-from" value={assignFrom} onChange={setAssignFrom} />
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="assign-primary"
                checked={assignPrimary}
                onCheckedChange={(checked) => setAssignPrimary(checked === true)}
              />
              <Label htmlFor="assign-primary" className="font-normal">
                Set as primary post
              </Label>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handleAssign}
              disabled={!assignPostId || !assignFrom || createMutation.isPending || updateMutation.isPending}
            >
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
