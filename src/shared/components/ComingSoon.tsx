import { Construction } from "lucide-react";
import { PageContainer } from "./PageContainer";
import { PageHeader } from "./PageHeader";
import { EmptyState } from "./EmptyState";

/**
 * Placeholder for modules not yet built to full depth — keeps every nav item
 * resolving to *something* per docs/07-BUILD-SEQUENCE.md Phase 2/3 "definition
 * of done" (no 404s), without pretending the screen is finished.
 */
export function ComingSoon({ moduleName, phase }: { moduleName: string; phase: string }) {
  return (
    <PageContainer>
      <PageHeader title={moduleName} />
      <EmptyState
        icon={Construction}
        title="Not built yet in this prototype pass"
        description={`${moduleName} is scheduled for ${phase} of docs/07-BUILD-SEQUENCE.md. See modules/ for the full screen inventory and feature specs.`}
      />
    </PageContainer>
  );
}
