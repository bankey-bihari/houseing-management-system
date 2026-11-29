import { db } from "@/mocks/db";
import { delay, LATENCY } from "@/mocks/delay";
import type { Address, Citizen } from "@/domain/types";
import { CITIZENS } from "./fixtures";

db.table<Citizen>("citizens").seed(CITIZENS);

/** F06-001 — prototype OTP is always this code; shown in the wizard's hint text (no real SMS is sent). */
export const MOCK_OTP_CODE = "123456";
const OTP_TTL_SECONDS = 120;
const OTP_MAX_ATTEMPTS = 3;

let otpAttemptsRemaining = OTP_MAX_ATTEMPTS;

export interface OtpRequestResult {
  expiresInSeconds: number;
  maxAttempts: number;
  /** True if the mobile already belongs to a registered citizen — F06-001's "duplicate-registration guidance". */
  alreadyRegistered: boolean;
}

export interface OtpVerifyResult {
  success: boolean;
  attemptsRemaining: number;
}

export interface RegisterCitizenInput {
  name: string;
  dob?: string;
  gender?: "male" | "female" | "other";
  aadhaar?: string;
  pan?: string;
  mobile: string;
  email?: string;
  address?: Address;
}

export const citizensGateway = {
  async list(): Promise<Citizen[]> {
    await delay(LATENCY.read);
    return db.table<Citizen>("citizens").list();
  },

  async get(id: string): Promise<Citizen | undefined> {
    await delay(LATENCY.read);
    return db.table<Citizen>("citizens").get(id);
  },

  async update(id: string, patch: Partial<Citizen>): Promise<Citizen> {
    await delay(LATENCY.write);
    return db.table<Citizen>("citizens").update(id, patch);
  },

  /** Step 3's "Send OTP" — resets the attempt window every time it's called (covers Resend too). */
  async requestOtp(mobile: string): Promise<OtpRequestResult> {
    await delay(LATENCY.write);
    otpAttemptsRemaining = OTP_MAX_ATTEMPTS;
    const alreadyRegistered = db.table<Citizen>("citizens").list().some((c) => c.mobile === mobile);
    return { expiresInSeconds: OTP_TTL_SECONDS, maxAttempts: OTP_MAX_ATTEMPTS, alreadyRegistered };
  },

  /** Step 3's "Verify" — mock code is `MOCK_OTP_CODE`; each wrong attempt burns down the shared attempt window. */
  async verifyOtp(_mobile: string, code: string): Promise<OtpVerifyResult> {
    await delay(LATENCY.write);
    const success = otpAttemptsRemaining > 0 && code === MOCK_OTP_CODE;
    if (!success) otpAttemptsRemaining = Math.max(0, otpAttemptsRemaining - 1);
    return { success, attemptsRemaining: otpAttemptsRemaining };
  },

  /** Step 5's completion action — persists the verified citizen and returns a registration reference. */
  async register(input: RegisterCitizenInput): Promise<{ citizen: Citizen; referenceId: string }> {
    await delay(LATENCY.write);
    const citizen = db.table<Citizen>("citizens").insert({
      id: `CIT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      name: input.name,
      mobile: input.mobile,
      email: input.email || undefined,
      status: "verified",
      dob: input.dob,
      gender: input.gender,
      aadhaar: input.aadhaar,
      pan: input.pan,
      address: input.address,
    });
    return { citizen, referenceId: `REG-${crypto.randomUUID().slice(0, 8).toUpperCase()}` };
  },
};
