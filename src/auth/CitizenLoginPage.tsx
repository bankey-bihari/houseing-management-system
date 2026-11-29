import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, ShieldCheck } from "lucide-react";
import { IDENTITIES, useIdentity } from "./IdentityProvider";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";

const CITIZEN_IDENTITY = IDENTITIES.find((i) => i.kind === "citizen")!;

/**
 * Citizen-only sign-in — F06-001 (OTP registration) / F06-002 (returning
 * citizen login). Deliberately separate from StaffLoginPage: this is the
 * front door citizens use to browse, apply, and book (docs/09-USER-FLOWS.md).
 * Mock only — no real OTP or credential check (docs/07-BUILD-SEQUENCE.md).
 */
export function CitizenLoginPage() {
  const { setIdentity } = useIdentity();
  const navigate = useNavigate();
  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");

  function handleContinue() {
    setIdentity(CITIZEN_IDENTITY);
    navigate("/portal");
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-gradient-primary p-6">
      <div aria-hidden className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-white/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-white/10 blur-3xl" />

      <Card className="relative w-full max-w-sm shadow-xl">
        <CardHeader>
          <div className="flex size-10 items-center justify-center rounded-lg bg-gradient-primary text-primary-foreground">
            <Home className="size-5" />
          </div>
          <CardTitle className="mt-2">Citizen Portal</CardTitle>
          <CardDescription>
            Login or register to browse homes, apply, and track your booking.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login">
            <TabsList className="w-full">
              <TabsTrigger value="login" className="flex-1">Login</TabsTrigger>
              <TabsTrigger value="register" className="flex-1">Register</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="flex flex-col gap-4 pt-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="mobile">Mobile number</Label>
                <Input
                  id="mobile"
                  inputMode="numeric"
                  placeholder="98XXXXXXXX"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  disabled={otpSent}
                />
              </div>
              {otpSent ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor="otp">OTP</Label>
                  <Input
                    id="otp"
                    inputMode="numeric"
                    placeholder="6-digit code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                </div>
              ) : null}
              {otpSent ? (
                <Button onClick={handleContinue}>Verify & Continue</Button>
              ) : (
                <Button onClick={() => setOtpSent(true)} disabled={!mobile}>
                  Send OTP
                </Button>
              )}
              <p className="text-center text-xs text-muted-foreground">
                Mock sign-in — no real OTP is sent (prototype).
              </p>
            </TabsContent>

            <TabsContent value="register" className="flex flex-col gap-4 pt-4">
              <p className="text-sm text-muted-foreground">
                New to the portal? Registration walks you through identity &amp; contact details,
                document upload, mobile OTP verification, and portal terms.
              </p>
              <Button asChild>
                <Link to="/citizen/register">Start Registration →</Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Mock registration — no real OTP or SMS (prototype).
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <div className="absolute bottom-6 flex flex-col items-center gap-1 text-primary-foreground/80">
        <Link to="/" className="text-sm hover:underline">← Back to home</Link>
        <Link to="/staff/login" className="inline-flex items-center gap-1 text-xs hover:underline">
          <ShieldCheck className="size-3" /> BDA employee? Staff login
        </Link>
      </div>
    </div>
  );
}
