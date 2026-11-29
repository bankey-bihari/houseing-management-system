import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, FileQuestion, RefreshCcw, Send } from "lucide-react";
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
import { balanceDueDate, totalCost } from "@/domain/calculations";
import { projectsGateway } from "@/modules/03-housing-project-management/mocks/gateway";
import { unitsGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { allotmentGateway } from "../mocks/gateway";

/**
 * Static template wording — Assumptions: "BDA supplies approved legal/business
 * wording and signatory authority rules." Not booking-specific, so it isn't
 * stored data; only the issue/reissue events themselves are persisted.
 */
const LETTER_TERMS = [
  "This allotment is subject to the terms of the application, the applicable BDA regulations, and this letter.",
  "Any balance amount must be settled as per the payment schedule communicated separately.",
  "Registration of the sale deed must be completed within the period notified by BDA.",
];

const CANCELLATION_POLICY =
  "BDA may cancel this allotment for non-compliance with the terms above or applicable BDA regulations, subject to the refund provisions in force at the time of cancellation.";

/** F09-001 — Allotment Letter Preview & Issue: template-based letter content, issue/release, and reissue with history. */
export function AllotmentLetterIssue() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { identity } = useIdentity();
  const queryClient = useQueryClient();

  const [reissueOpen, setReissueOpen] = useState(false);
  const [reissueReason, setReissueReason] = useState("");

  const { data: record, isLoading: loadingBooking } = useQuery({
    queryKey: ["allotment", "booking", bookingId],
    queryFn: () => allotmentGateway.getBooking(bookingId!),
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
  const { data: history, isLoading: loadingHistory } = useQuery({
    queryKey: ["allotment", "history", bookingId],
    queryFn: () => allotmentGateway.getHistory(bookingId!),
    enabled: !!bookingId,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["allotment", "history", bookingId] });
    queryClient.invalidateQueries({ queryKey: ["allotment", "eligible-worklist"] });
  };

  const issueMutation = useMutation({
    mutationFn: () => allotmentGateway.issue(bookingId!, identity.label),
    onSuccess: () => {
      invalidate();
      toast.success("Allotment letter issued and released");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const reissueMutation = useMutation({
    mutationFn: (reason: string) => allotmentGateway.reissue(bookingId!, identity.label, reason),
    onSuccess: () => {
      invalidate();
      toast.success("Allotment letter reissued");
      setReissueOpen(false);
      setReissueReason("");
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const isLoading = loadingBooking || (!!record && (loadingUnit || loadingHistory));

  if (isLoading) {
    return (
      <PageContainer>
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </PageContainer>
    );
  }

  if (!record) {
    return (
      <PageContainer>
        <EmptyState
          icon={FileQuestion}
          title="Booking not found"
          description={`No booking exists with reference ${bookingId ?? ""}.`}
          action={
            <Button asChild variant="outline">
              <Link to="..">Back to Worklist</Link>
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const { booking, application, due } = record;
  const rows = history ?? [];
  const currentLetter = rows[rows.length - 1];
  const canIssue = booking.status === "confirmed" && due?.status === "settled" && rows.length === 0;
  const canReissue = rows.length > 0;

  return (
    <PageContainer>
      <PageHeader
        title={`Allotment Letter — ${booking.id}`}
        description="Template-based letter preview, issue, release, and reissue — F09-001."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="..">
              <ArrowLeft />
              Back to Worklist
            </Link>
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-base">Letter Preview</CardTitle>
            <Badge variant={currentLetter ? "create" : "outline"}>
              {currentLetter ? `${currentLetter.status === "reissued" ? "Reissued" : "Issued"} · v${currentLetter.version}` : "Not Yet Issued"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-border bg-muted/30 p-6">
            <div className="text-center">
              <p className="text-xs tracking-wide text-muted-foreground uppercase">Bangalore Development Authority</p>
              <h2 className="mt-1 text-lg font-semibold">Allotment Letter</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {currentLetter
                  ? `${currentLetter.id} · ${format(new Date(currentLetter.issuedAt), "d MMM yyyy")}`
                  : "Draft preview — not yet issued"}
              </p>
            </div>

            <Separator className="my-4" />

            <dl className="grid grid-cols-2 gap-y-3 text-sm sm:grid-cols-4">
              <dt className="text-muted-foreground">Booking No.</dt>
              <dd className="font-medium">{booking.id}</dd>
              <dt className="text-muted-foreground">Applicant</dt>
              <dd className="font-medium">{application?.applicant?.fullName ?? "—"}</dd>
              <dt className="text-muted-foreground">Project</dt>
              <dd className="font-medium">{project?.name ?? "—"}</dd>
              <dt className="text-muted-foreground">Unit</dt>
              <dd className="font-medium">
                {unit?.unitNo ?? booking.unitId}
                {unit?.tower ? ` · Tower ${unit.tower}` : ""}
              </dd>
              <dt className="text-muted-foreground">Carpet / Built-up Area</dt>
              <dd className="font-medium">{unit ? `${unit.areas.carpet} / ${unit.areas.builtUp} sqft` : "—"}</dd>
              <dt className="text-muted-foreground">Balance Due Date</dt>
              <dd className="font-medium">{format(balanceDueDate(booking), "d MMM yyyy")}</dd>
              <dt className="text-muted-foreground">Total Cost</dt>
              <dd className="font-tabular font-medium">{unit ? formatRupees(totalCost(unit.pricing)) : "—"}</dd>
              <dt className="text-muted-foreground">Amount Paid</dt>
              <dd className="font-tabular font-medium">{due ? formatRupees(due.paidAmount) : "—"}</dd>
            </dl>

            <Separator className="my-4" />

            <div className="space-y-3 text-sm">
              <div>
                <p className="font-medium">Terms</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                  {LETTER_TERMS.map((term) => (
                    <li key={term}>{term}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-medium">Cancellation Policy</p>
                <p className="text-muted-foreground">{CANCELLATION_POLICY}</p>
              </div>
            </div>

            <Separator className="my-4" />

            <div className="text-sm">
              <p className="text-muted-foreground">For Bangalore Development Authority</p>
              <p className="mt-4 font-medium">{currentLetter?.issuedBy ?? identity.label}</p>
              <p className="text-muted-foreground">Housing & Estate Officer</p>
            </div>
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
            disabled={!canIssue || issueMutation.isPending}
            title={
              canIssue
                ? undefined
                : rows.length > 0
                  ? "Already issued — use Reissue for a marked copy."
                  : "The booking amount must be fully settled before issue."
            }
            onClick={() => issueMutation.mutate()}
          >
            <Send />
            Issue & Release Letter
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canReissue || reissueMutation.isPending}
            title={canReissue ? undefined : "Issue the original letter before it can be reissued."}
            onClick={() => setReissueOpen(true)}
          >
            <RefreshCcw />
            Reissue
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Issue / Reissue History</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not yet issued — no history.</p>
          ) : (
            <div className="flex flex-col divide-y divide-border">
              {rows.map((letter) => (
                <div key={letter.id} className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={letter.status === "issued" ? "create" : "outline"}>
                        {letter.status === "issued" ? "Original" : "Reissue"} · v{letter.version}
                      </Badge>
                      <span className="text-sm font-medium">{letter.issuedBy}</span>
                    </div>
                    {letter.reissueReason ? (
                      <p className="mt-1 text-sm text-muted-foreground">{letter.reissueReason}</p>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {format(new Date(letter.issuedAt), "d MMM yyyy, h:mm a")}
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
            <DialogTitle>Reissue Allotment Letter</DialogTitle>
            <DialogDescription>
              A reissued letter is marked as such and retains the original reference. State the reason for this
              reissue.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={reissueReason}
            onChange={(e) => setReissueReason(e.target.value)}
            placeholder="e.g. Applicant name corrected after issue"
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
