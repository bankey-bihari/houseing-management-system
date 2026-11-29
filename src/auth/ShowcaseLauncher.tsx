import type { KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Banknote,
  Building2,
  ClipboardCheck,
  FileSignature,
  HardHat,
  KeyRound,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { IDENTITIES, useIdentity, type Identity } from "./IdentityProvider";
import { getPrimaryModuleId, MODULE_META, type IdentityKind, type ModuleId } from "./permissions.config";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Badge } from "@/shared/components/ui/badge";

const ICONS: Record<IdentityKind, LucideIcon> = {
  superAdmin: ShieldCheck,
  engineeringOfficer: HardHat,
  housingEstateOfficer: Building2,
  accountsOfficer: Banknote,
  registrationOfficer: FileSignature,
  possessionOfficer: KeyRound,
  approver: ClipboardCheck,
  auditor: ClipboardCheck,
  citizen: UserRound,
};

const BLURBS: Record<IdentityKind, string> = {
  superAdmin: "Full system configuration — users, roles, posts, masters, workflows, and data migration.",
  engineeringOfficer: "Creates and manages housing projects and unit inventory — pricing, documents, status lifecycle.",
  housingEstateOfficer: "Runs notifications, applications, bookings, and NOC requests end-to-end.",
  accountsOfficer: "Owns payment dues, reconciliation, and financial reporting.",
  registrationOfficer: "Drafts sale deeds and records offline registration.",
  possessionOfficer: "Issues possession letters and manages handover.",
  approver: "Additive approval authority layered on top of another Post.",
  auditor: "Read-only oversight across every module, plus the full access-audit trail.",
  citizen: "Registers, browses inventory, applies, pays, and tracks their own case.",
};

/**
 * Modules with a real built screen at their index route (docs/07-BUILD-SEQUENCE.md /
 * CLAUDE.md "Current build state"). Everything else's index route is a
 * ComingSoon placeholder — flagged here so the card grid sets client
 * expectations honestly instead of surprising a live demo.
 */
const BUILT_MODULES = new Set<ModuleId>(["01", "06"]);

function destinationFor(identity: Identity): string {
  if (identity.kind === "citizen") return "/portal";
  const moduleId = getPrimaryModuleId(identity.kind);
  return moduleId ? `/console/${MODULE_META[moduleId].path}` : "/console";
}

function landingModuleFor(identity: Identity): ModuleId | undefined {
  return identity.kind === "citizen" ? "06" : getPrimaryModuleId(identity.kind);
}

/**
 * Client-facing "pick a user, see their screen" launcher. Selecting a card
 * sets the active Identity (same context the header ProfileBadge reads from)
 * and navigates straight to that identity's primary module — no login form,
 * this is a demo aid, not a real auth surface.
 */
export function ShowcaseLauncher() {
  const { setIdentity } = useIdentity();
  const navigate = useNavigate();

  function select(identity: Identity) {
    setIdentity(identity);
    navigate(destinationFor(identity));
  }

  function onCardKeyDown(event: KeyboardEvent<HTMLDivElement>, identity: Identity) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(identity);
    }
  }

  return (
    <div className="min-h-svh bg-muted/40 p-6 lg:p-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-2">
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
            ← Back to home
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">Choose a user to preview</h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Pick any BDA identity below to sign in as that user and open the screen they land on. Use the
            role switcher in the top bar afterwards to jump between identities without coming back here.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {IDENTITIES.map((identity) => {
            const Icon = ICONS[identity.kind];
            const isLive = BUILT_MODULES.has(landingModuleFor(identity) as ModuleId);

            return (
              <Card
                key={identity.kind}
                role="button"
                tabIndex={0}
                onClick={() => select(identity)}
                onKeyDown={(e) => onCardKeyDown(e, identity)}
                className="cursor-pointer transition-colors hover:border-primary hover:shadow-md focus-visible:border-primary focus-visible:outline-none"
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground">
                      <Icon className="size-5" />
                    </div>
                    <Badge variant={isLive ? "full" : "outline"}>
                      {isLive ? "Live preview" : "Coming soon"}
                    </Badge>
                  </div>
                  <CardTitle className="mt-2">{identity.label}</CardTitle>
                  <CardDescription>{BLURBS[identity.kind]}</CardDescription>
                </CardHeader>
                <CardFooter>
                  <span className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
                    View dashboard <ArrowRight className="size-4" />
                  </span>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
