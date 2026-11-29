import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { personsGateway } from "../mocks/gateway";

/** F01-001 — Person Master & Person–Post Mapping: Person Register (List). */
export function PersonRegister() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["persons"], queryFn: personsGateway.list });

  return (
    <PageContainer>
      <PageHeader
        title="Person Register"
        description="Search, view, and export the staff master — F01-001."
        actions={<Button onClick={() => navigate("persons/new")}>New Person</Button>}
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Employee Ref</TableHead>
              <TableHead>Mobile</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.map((person) => (
              <TableRow
                key={person.id}
                className="cursor-pointer"
                onClick={() => navigate(`persons/${person.id}/edit`)}
              >
                <TableCell className="font-medium">{person.name}</TableCell>
                <TableCell className="text-muted-foreground">{person.employeeRef}</TableCell>
                <TableCell>{person.mobile}</TableCell>
                <TableCell>{person.email}</TableCell>
                <TableCell>
                  <Badge variant={person.status === "active" ? "view" : "outline"}>{person.status}</Badge>
                </TableCell>
                <TableCell>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(event) => {
                      event.stopPropagation();
                      navigate(`persons/${person.id}/posts`);
                    }}
                  >
                    Post Mapping
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
