import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { IDENTITIES, useIdentity } from "./IdentityProvider";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

const STAFF_IDENTITIES = IDENTITIES.filter((i) => i.kind !== "citizen");

/**
 * Internal BDA employee sign-in — F01-004 credential validation + Post
 * resolution. Deliberately separate from CitizenLoginPage: plain, no
 * citizen branding, not linked prominently from the public landing page.
 * Mock only — the Post/identity select stands in for real credential-based
 * Post resolution (docs/07-BUILD-SEQUENCE.md Phase 0).
 */
export function StaffLoginPage() {
  const { setIdentity } = useIdentity();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(STAFF_IDENTITIES[0].kind);

  function handleSignIn() {
    const identity = STAFF_IDENTITIES.find((i) => i.kind === selected) ?? STAFF_IDENTITIES[0];
    setIdentity(identity);
    navigate("/console");
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-muted p-6">
      <Card className="w-full max-w-sm border-border shadow-lg">
        <CardHeader>
          <div className="flex size-10 items-center justify-center rounded-lg bg-foreground text-background">
            <ShieldCheck className="size-5" />
          </div>
          <CardTitle className="mt-2">BDA Staff Sign-In</CardTitle>
          <CardDescription>Internal employee access only.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="emp-id">Employee ID</Label>
            <Input id="emp-id" placeholder="BDA-EMP-0000" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" placeholder="••••••••" />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Sign in as (prototype Post switch)</Label>
            <Select value={selected} onValueChange={(v) => setSelected(v as typeof selected)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STAFF_IDENTITIES.map((i) => (
                  <SelectItem key={i.kind} value={i.kind}>
                    {i.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleSignIn}>Sign In</Button>
          <p className="text-center text-xs text-muted-foreground">
            Mock sign-in — no real credentials are checked (prototype).
          </p>
        </CardContent>
      </Card>
      <Link
        to="/"
        className="absolute bottom-6 text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        ← Back to citizen portal
      </Link>
    </div>
  );
}
