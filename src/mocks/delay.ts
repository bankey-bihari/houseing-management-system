/**
 * Artificial latency for the mock API layer — docs/04-MOCK-DATA-STRATEGY.md §3.2.
 * Per-operation defaults (reads vs writes vs reports) so loading states are
 * demoable without one-off delays written per feature.
 */
export const LATENCY = {
  read: undefined,
  write: 600,
  report: 900,
} as const;

let speedMultiplier = 1;

/** Dev-only network-conditions control (Fast/Normal/Slow) — scales every delay globally. */
export function setNetworkSpeed(multiplier: number) {
  speedMultiplier = multiplier;
}

export async function delay(ms?: number) {
  const base = ms ?? 300 + Math.random() * 400;
  await new Promise((resolve) => setTimeout(resolve, base * speedMultiplier));
}
