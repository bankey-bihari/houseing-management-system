import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Network } from "lucide-react";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { detectManagerCycles } from "@/domain/calculations";
import { personPostMappingGateway, personsGateway, postsGateway } from "../mocks/gateway";
import type { Person, PersonPostMapping, Post } from "@/domain/types";

function isMappingActive(mapping: PersonPostMapping): boolean {
  return !mapping.effectiveTo || new Date(mapping.effectiveTo) > new Date();
}

interface PostNode {
  post: Post;
  children: PostNode[];
}

/** Groups Posts under their managerPostId. Cyclic Posts (flagged separately) are
 * rendered as their own roots so a loop in the stored data can't recurse forever. */
function buildTree(posts: Post[], cyclicPostIds: Set<string>): PostNode[] {
  const nodesById = new Map<string, PostNode>(posts.map((post) => [post.id, { post, children: [] }]));
  const roots: PostNode[] = [];

  for (const post of posts) {
    const node = nodesById.get(post.id)!;
    const managerId = cyclicPostIds.has(post.id) ? undefined : post.managerPostId;
    const managerNode = managerId ? nodesById.get(managerId) : undefined;
    if (managerNode) {
      managerNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

/** F01-003 — Post Master, Post–Role & Post–Manager Mapping: Org Hierarchy View (Detail). */
export function OrgHierarchyView() {
  const { data: posts, isLoading: isLoadingPosts } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });
  const { data: persons, isLoading: isLoadingPersons } = useQuery({
    queryKey: ["persons"],
    queryFn: personsGateway.list,
  });
  const { data: mappings, isLoading: isLoadingMappings } = useQuery({
    queryKey: ["personPostMappings"],
    queryFn: personPostMappingGateway.list,
  });

  const personsById = useMemo(() => new Map(persons?.map((person) => [person.id, person])), [persons]);

  const incumbentsByPost = useMemo(() => {
    const map = new Map<string, Person[]>();
    for (const mapping of mappings ?? []) {
      if (!isMappingActive(mapping)) continue;
      const person = personsById.get(mapping.personId);
      if (!person) continue;
      const incumbents = map.get(mapping.postId) ?? [];
      incumbents.push(person);
      map.set(mapping.postId, incumbents);
    }
    return map;
  }, [mappings, personsById]);

  const cyclicPostIds = useMemo(() => detectManagerCycles(posts ?? []), [posts]);
  const tree = useMemo(() => buildTree(posts ?? [], cyclicPostIds), [posts, cyclicPostIds]);

  const isLoading = isLoadingPosts || isLoadingPersons || isLoadingMappings;

  function renderNode(node: PostNode, depth: number) {
    const incumbents = incumbentsByPost.get(node.post.id) ?? [];
    const isCyclic = cyclicPostIds.has(node.post.id);

    return (
      <div key={node.post.id}>
        <div
          className="flex flex-wrap items-center gap-2 border-b border-border py-2 last:border-b-0"
          style={{ paddingLeft: depth * 24 }}
        >
          <span className="font-medium">{node.post.title}</span>
          <span className="text-sm text-muted-foreground">{node.post.code}</span>
          {isCyclic ? <Badge variant="destructive">Circular reference</Badge> : null}
          {incumbents.length > 0 ? (
            incumbents.map((person) => (
              <Badge key={person.id} variant="secondary">
                {person.name}
              </Badge>
            ))
          ) : (
            <Badge variant="outline">Vacant</Badge>
          )}
        </div>
        {node.children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title="Org Hierarchy View"
        description="Post manager-chain, indented by reporting level, with current incumbents — F01-003."
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : tree.length > 0 ? (
        <div className="rounded-lg border border-border px-4">{tree.map((node) => renderNode(node, 0))}</div>
      ) : (
        <EmptyState icon={Network} title="No Posts found" description="Create a Post to see the org hierarchy." />
      )}
    </PageContainer>
  );
}
