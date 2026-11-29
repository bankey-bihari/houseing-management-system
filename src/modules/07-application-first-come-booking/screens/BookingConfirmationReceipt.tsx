import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, Download, FileQuestion, RefreshCcw, Send } from "lucide-react";
import { toast } from "sonner";

import { useIdentity } from "@/auth/IdentityProvider";
import { PageContainer } from "@/shared/components/PageContainer";
import { PageHeader } from "@/shared/components/PageHeader";
import { EmptyState } from "@/shared/components/EmptyState";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Separator } from "@/shared/components/ui/separator";
import { Textarea } from "@/shared/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatRupees } from "@/shared/lib/format";
import { balanceDueDate } from "@/domain/calculations";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway, parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
import { bookingsGateway, confirmationGateway } from "../mocks/gateway";

/** F07-006 — Booking Confirmation & Receipts: the standalone officer-facing preview/release/reissue screen, distinct from the wizard's inline BookingConfirmedStep. */
export function BookingConfirmationReceipt() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const [reissueOpen, setReissueOpen] = useState(false);
  const [reissueReason, setReissueReason] = useState("");
  const [downloadedAt, setDownloadedAt] = useState<string>();

  const { data: record, isLoading: loadingBooking } = useQuery({
    queryKey: ["bookings", bookingId],
    queryFn: () => bookingsGateway.get(bookingId!),
    enabled: !!bookingId,
  });
  const { data: unit, isLoading: loadingUnit } = useQuery({
    queryKey: ["units", record?.booking.unitId],
    queryFn: () => unitsGateway.get(record!.booking.unitId),
    enabled: !!record,
  });
  const { data: project } = useQuery({
    queryKey: ["projects", unit?.projectId],
    queryFn: () => projectsGateway.get(unit!.projectId),
    enabled: !!unit,
  });
  const { data: doc, isLoading: loadingDoc } = useQuery({
    queryKey: ["bookingConfirmations", bookingId],
    queryFn: () => confirmationGateway.getForBooking(bookingId!),
    enabled: !!bookingId,
  });
  const { data: parkingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", record?.booking.parkingSlotIds ?? []],
    queryFn: () => parkingGateway.getParkingSlotsByIds(record!.booking.parkingSlotIds!),
    enabled: !!record?.booking.parkingSlotIds?.length,
  });

  const invalidateDoc = () => queryClient.invalidateQueries({ queryKey: ["bookingConfirmations", bookingId] });

  const releaseMutation = useMutation({
    mutationFn: () => confirmationGateway.release(bookingId!, identity.label),
    onSuccess: () => {
      invalidateDoc();
      toast.success("Booking confirmation released");
    },
  });

  const reissueMutation = useMutation({
    mutationFn: (reason: string) => confirmationGateway.reissue(bookingId!, identity.label, reason),
    onSuccess: () => {
      invalidateDoc();
      toast.success("Booking confirmation reissued");
      setReissueOpen(false);
      setReissueReason("");
    },
  });

  const isLoading = loadingBooking || (!!record && (loadingUnit || loadingDoc));

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record || !doc) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Confirmation not available"
          description={
            !record
              ? `No booking exists with reference ${bookingId ?? ""}.`
              : "No confirmation artefact exists for this booking — a confirmation is produced only for a confirmed booking."
          }
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Booking</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application, due, attempt } = record;
  const canRelease = doc.status === "not-released" && booking.status === "confirmed";
  const canReissue = doc.status === "released";
  const canDownload = doc.status === "released";

  function handleDownload() {
    toast.success("Downloading booking confirmation…");
    setDownloadedAt(new Date().toISOString());
  }

  return (
    <PageContainer>
      <PageHeader
        title={`Booking Confirmation — ${booking.id}`}
        description="Preview, release, download, and reissue the confirmation artefact — F07-006."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="..">
              <ArrowLeft />
              Back to Booking
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Confirmation Preview</CardTitle>
            <Badge variant={doc.status === "released" ? "create" : "outline"}>
              {doc.status === "released" ? "Released" : "Not Released"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-6">
            <div className="text-center">
              <p className="text-xs tracking-wide text-muted-foreground uppercase">Booking Development Authority</p>
              <h2 className="mt-1 text-lg font-semibold">Booking Confirmation</h2>
            </div>

            <Separator className="my-4" />

            <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">Booking No.</dt>
              <dd className="font-medium">{booking.id}</dd>
              <dt className="text-muted-foreground">Booking Date</dt>
              <dd className="font-medium">{format(new Date(booking.bookingDate), "d MMM yyyy")}</dd>
              <dt className="text-muted-foreground">Applicant</dt>
              <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
              <dt className="text-muted-foreground">Application</dt>
              <dd className="font-medium">{booking.applicationId}</dd>
              <dt className="text-muted-foreground">Project</dt>
              <dd className="font-medium">{project?.name ?? "—"}</dd>
              <dt className="text-muted-foreground">Unit</dt>
              <dd className="font-medium">{unit?.unitNo ?? booking.unitId}</dd>
              <dt className="text-muted-foreground">Balance Due Date</dt>
              <dd className="font-medium">{format(balanceDueDate(booking), "d MMM yyyy")}</dd>
              <dt className="text-muted-foreground">Booking Amount Paid</dt>
              <dd className="font-tabular font-medium">{formatRupees(due.paidAmount)}</dd>
              {parkingSlots && parkingSlots.length > 0 ? (
                <>
                  <dt className="text-muted-foreground">Parking</dt>
                  <dd className="font-medium">
                    {parkingSlots.map((s) => s.slotNo).join(", ")} ({formatRupees(parkingSlotsTotal(parkingSlots))})
                  </dd>
                </>
              ) : null}
            </dl>

            <Separator className="my-4" />

            <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">Linked Payment Receipt</dt>
              <dd className="font-medium">{attempt.gatewayRef ?? "—"}</dd>
              <dt className="text-muted-foreground">Payment Status</dt>
              <dd className="font-medium capitalize">{attempt.status}</dd>
            </dl>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={!canRelease || releaseMutation.isPending}
            title={
              canRelease
                ? undefined
                : doc.status === "released"
                  ? "Already released — use Reissue for a marked copy."
                  : "Only a confirmed booking can be released."
            }
            onClick={() => releaseMutation.mutate()}
          >
            <Send />
            Release
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canDownload}
            title={canDownload ? undefined : "Release the confirmation before it can be downloaded."}
            onClick={handleDownload}
          >
            <Download />
            Download
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canReissue}
            title={canReissue ? undefined : "Release the original confirmation before it can be reissued."}
            onClick={() => setReissueOpen(true)}
          >
            <RefreshCcw />
            Reissue
          </Button>
          {downloadedAt ? (
            <span className="text-xs text-muted-foreground">
              Downloaded {format(new Date(downloadedAt), "d MMM yyyy, h:mm a")}
            </span>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Issue / Reissue History</CardTitle>
        </CardHeader>
        <CardContent>
          {doc.history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not yet released — no issue history.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {doc.history.map((issue) => (
                <div key={issue.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={issue.type === "original" ? "create" : "outline"}>
                        {issue.type === "original" ? "Original" : "Reissue"}
                      </Badge>
                      <span className="text-sm font-medium">{issue.issuedBy}</span>
                    </div>
                    {issue.reason ? <p className="mt-1 text-sm text-muted-foreground">{issue.reason}</p> : null}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {format(new Date(issue.issuedAt), "d MMM yyyy, h:mm a")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={reissueOpen} onOpenChange={setReissueOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reissue Booking Confirmation</DialogTitle>
            <DialogDescription>
              A reissued copy is marked as such and retains the original reference. State the reason for this
              reissue.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reissueReason}
            onChange={(e) => setReissueReason(e.target.value)}
            placeholder="e.g. Citizen reported the original copy lost"
            rows={3}
          />
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              disabled={!reissueReason.trim() || reissueMutation.isPending}
              onClick={() => reissueMutation.mutate(reissueReason.trim())}
            >
              Reissue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
