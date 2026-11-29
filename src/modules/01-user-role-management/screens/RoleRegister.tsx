import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { postsGateway, rolesGateway } from "../mocks/gateway";

/** F01-002 — Roles & Permission Sets: Role Register (List). */
export function RoleRegister() {
  const navigate = useNavigate();
  const { data: roles, isLoading: rolesLoading } = useQuery({ queryKey: ["roles"], queryFn: rolesGateway.list });
  const { data: posts, isLoading: postsLoading } = useQuery({ queryKey: ["posts"], queryFn: postsGateway.list });
  const isLoading = rolesLoading || postsLoading;

  function postsUsing(roleId: string): number {
    return posts?.filter((post) => post.roleId === roleId).length ?? 0;
  }

  return (
    <PageContainer>
      <PageHeader
        title="Role Register"
        description="Roles and their module/action permission sets — F01-002."
        actions={<Button onClick={() => navigate("new")}>New Role</Button>}
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Modules</TableHead>
              <TableHead>Posts Using It</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {roles?.map((role) => (
              <TableRow key={role.id} className="cursor-pointer" onClick={() => navigate(`${role.id}/edit`)}>
                <TableCell className="font-medium">{role.name}</TableCell>
                <TableCell className="text-muted-foreground">{role.permissions.length}</TableCell>
                <TableCell className="text-muted-foreground">{postsUsing(role.id)}</TableCell>
                <TableCell>
                  <Badge variant={role.status === "active" ? "view" : "outline"}>{role.status}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
