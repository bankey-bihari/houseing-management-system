import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserRoundX } from "lucide-react";
import { toast } from "sonner";

import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { citizensGateway } from "@/modules/06-citizen-registration-portal/mocks/gateway";
import { credentialLinkageGateway } from "../mocks/gateway";
import type { CredentialLinkage } from "@/domain/types";

const STATUS_BADGE: Record<CredentialLinkage["status"], "view" | "outline" | "destructive"> = {
  linked: "view",
  unlinked: "outline",
  exception: "destructive",
};

function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** F01-005 — Citizen Credential Linkage: Citizen Credential Linkage Register (List). */
export function CitizenCredentialLinkageRegister() {
  const queryClient = useQueryClient();

  const { data: citizens, isLoading: citizensLoading } = useQuery({
    queryKey: ["citizens"],
    queryFn: citizensGateway.list,
  });
  const { data: linkages, isLoading: linkagesLoading } = useQuery({
    queryKey: ["credentialLinkages"],
    queryFn: credentialLinkageGateway.list,
  });
  const isLoading = citizensLoading || linkagesLoading;

  const linkageByCitizen = useMemo(
    () => new Map(linkages?.map((linkage) => [linkage.citizenId, linkage])),
    [linkages],
  );

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["credentialLinkages"] });

  const linkMutation = useMutation({
    mutationFn: (citizenId: string) => credentialLinkageGateway.link(citizenId),
    onSuccess: () => {
      invalidate();
      toast.success("Credential linked");
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: (linkageId: string) => credentialLinkageGateway.unlink(linkageId),
    onSuccess: () => {
      invalidate();
      toast.success("Credential unlinked");
    },
  });

  const isMutating = linkMutation.isPending || unlinkMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="Citizen Credential Linkage Register"
        description="Link or unlink a citizen's verified portal identity to the shared access-control record — F01-005."
      />
      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : citizens && citizens.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Citizen Name</TableHead>
              <TableHead>Linkage Status</TableHead>
              <TableHead>Linkage Date</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {citizens.map((citizen) => {
              const linkage = linkageByCitizen.get(citizen.id);
              const status = linkage?.status ?? "unlinked";
              const isLinked = status === "linked";
              const canLink = citizen.status === "verified";
              return (
                <TableRow key={citizen.id}>
                  <TableCell className="font-medium">{citizen.name}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[status]}>{status}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(linkage?.linkageDate)}</TableCell>
                  <TableCell>
                    {isLinked ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isMutating}
                        onClick={() => unlinkMutation.mutate(linkage!.id)}
                      >
                        Unlink
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isMutating || !canLink}
                        title={canLink ? undefined : "Citizen mobile must be OTP-verified before linkage"}
                        onClick={() => linkMutation.mutate(citizen.id)}
                      >
                        Link
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <EmptyState
          icon={UserRoundX}
          title="No citizens found"
          description="No citizen profiles are available for credential linkage yet."
        />
      )}
    </PageContainer>
  );
}
