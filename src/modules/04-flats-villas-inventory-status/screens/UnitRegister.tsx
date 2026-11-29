import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Building2 } from "lucide-react";

import { usePermission } from "@/auth/usePermission";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

import { unitsGateway } from "../mocks/gateway";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import type { Unit } from "@/domain/types";

/** Derives Flat vs Villa from `propertyType` (e.g. "2BHK", "3BHK Villa") — no separate field exists on Unit. */
function propertyTypeLabel(unit: Unit): "Flat" | "Villa" {
  return unit.propertyType.includes("Villa") ? "Villa" : "Flat";
}

function bhkLabel(unit: Unit): string {
  const match = unit.propertyType.match(/^(\d+)\s*BHK/i);
  return match ? `${match[1]} BHK` : unit.propertyType;
}

function locationLabel(unit: Unit): string {
  if (unit.tower && unit.floor != null) return `Tower ${unit.tower} · Floor ${unit.floor}`;
  if (unit.tower) return `Tower ${unit.tower}`;
  return "—";
}

/** F04-001 — Flat & Villa Unit Register: searchable list of units under housing projects. */
export function UnitRegister() {
  const badge = usePermission("04");
  const [projectFilter, setProjectFilter] = useState<string>("all");

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsGateway.list,
  });
  const { data: units, isLoading: loadingUnits } = useQuery({
    queryKey: ["units", "register", projectFilter],
    queryFn: () =>
      projectFilter === "all" ? unitsGateway.list() : unitsGateway.listByProject(projectFilter),
  });

  const projectById = useMemo(() => new Map(projects?.map((p) => [p.id, p])), [projects]);

  if (badge === "—") {
    return (
      <PageContainer>
        <EmptyState
          icon={Building2}
          title="Unit Register not available"
          description="This identity has no access to Module 04 — switch identities to view the unit register."
        />
      </PageContainer>
    );
  }

  const isLoading = loadingProjects || loadingUnits;

  return (
    <PageContainer>
      <PageHeader
        title="Unit Register"
        description="Flat and villa inventory under housing projects — F04-001."
        actions={
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-[220px]" aria-label="Filter by project">
              <SelectValue placeholder="Filter by project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects?.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {isLoading || !units ? (
        <>
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-64 w-full" />
        </>
      ) : units.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No units found"
          description="No units are registered for this project yet."
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Unit No.</TableHead>
              <TableHead>Property Type</TableHead>
              <TableHead>Tower/Block/Floor</TableHead>
              <TableHead>BHK</TableHead>
              <TableHead>Construction Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {units.map((unit) => (
              <TableRow key={unit.id}>
                <TableCell className="font-medium">{unit.unitNo}</TableCell>
                <TableCell className="text-muted-foreground">
                  {propertyTypeLabel(unit)}
                  {projectById.get(unit.projectId) ? ` — ${projectById.get(unit.projectId)!.name}` : ""}
                </TableCell>
                <TableCell className="text-muted-foreground">{locationLabel(unit)}</TableCell>
                <TableCell>{bhkLabel(unit)}</TableCell>
                <TableCell>
                  <Badge variant={unit.constructionStatus === "Ready to move" ? "create" : "outline"}>
                    {unit.constructionStatus}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {badge === "F" && projectById.get(unit.projectId)?.status === "published" ? (
                    <Button asChild variant="outline" size="sm">
                      <Link to={`${unit.id}/change-request`}>Propose Change</Link>
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageContainer>
  );
}
