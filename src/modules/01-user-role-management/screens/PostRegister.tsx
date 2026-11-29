import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { postsGateway } from "../mocks/gateway";

/** F01-003 — Post Master, Post–Role & Post–Manager Mapping: Post Register (List). */
export function PostRegister() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });

  function managerLabel(managerPostId?: string): string {
    const manager = data?.find((p) => p.id === managerPostId);
    return manager ? `${manager.code} — ${manager.title}` : "—";
  }

  return (
    <PageContainer>
      <PageHeader
        title="Post Register"
        description="Post → Role assignment and manager hierarchy — F01-003."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate("hierarchy")}>
              View Hierarchy
            </Button>
            <Button onClick={() => navigate("new")}>New Post</Button>
          </>
        }
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Org Unit</TableHead>
              <TableHead>Manager Post</TableHead>
              <TableHead>Approval Eligible</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.map((post) => (
              <TableRow
                key={post.id}
                className="cursor-pointer"
                onClick={() => navigate(`${post.id}/edit`)}
              >
                <TableCell className="font-medium">{post.code}</TableCell>
                <TableCell>{post.title}</TableCell>
                <TableCell className="text-muted-foreground">{post.orgUnit}</TableCell>
                <TableCell className="text-muted-foreground">{managerLabel(post.managerPostId)}</TableCell>
                <TableCell>{post.approvalLevelEligible ? "Yes" : "No"}</TableCell>
                <TableCell>
                  <Badge variant={post.status === "active" ? "view" : "outline"}>{post.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
