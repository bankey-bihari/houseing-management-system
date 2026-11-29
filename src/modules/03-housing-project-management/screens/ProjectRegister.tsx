import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import type { Project } from "@/domain/types";
import { projectsGateway } from "../mocks/gateway";

const STATUS_VARIANT: Record<Project["status"], "outline" | "secondary" | "view" | "destructive"> = {
  draft: "outline",
  "pending-approval": "secondary",
  approved: "secondary",
  published: "view",
  archived: "destructive",
};

/** F03-001 — Housing Project Register (List). */
export function ProjectRegister() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["projects"], queryFn: projectsGateway.list });

  return (
    <PageContainer>
      <PageHeader
        title="Project Register"
        description="Search, view, and export the housing project master — F03-001."
        actions={
          <Button variant="outline" size="sm" onClick={() => navigate("approvals")}>
            Approval Worklist
          </Button>
        }
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Project</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Layout</TableHead>
              <TableHead>Phase</TableHead>
              <TableHead>Zone</TableHead>
              <TableHead>Units</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.map((project) => (
              <TableRow key={project.id}>
                <TableCell>
                  <div className="font-medium">{project.name}</div>
                  <div className="text-sm text-muted-foreground">{project.id}</div>
                </TableCell>
                <TableCell className="text-muted-foreground">{project.location.city}</TableCell>
                <TableCell>{project.type}</TableCell>
                <TableCell className="text-muted-foreground">{project.location.phase ?? "—"}</TableCell>
                <TableCell className="text-muted-foreground">{project.location.zone}</TableCell>
                <TableCell>{project.unitCounts.total}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_VARIANT[project.status]} className="capitalize">
                    {project.status.replace("-", " ")}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => navigate(`${project.id}/history`)}>
                      History
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => navigate(`${project.id}/publish`)}>
                      Publish Control
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
