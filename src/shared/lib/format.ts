/**
 * Indian numbering formatters — Lakh (10^5) / Crore (10^7) notation is the
 * convention every Indian real-estate and government housing listing uses
 * for prices; a raw `toLocaleString("en-IN")` rupee figure reads as foreign
 * on a BDA-facing screen.
 */
export function formatRupeesCompact(amount: number): string {
  if (amount >= 1_00_00_000) {
    return `₹${(amount / 1_00_00_000).toFixed(2)} Cr`;
  }
  if (amount >= 1_00_000) {
    return `₹${(amount / 1_00_000).toFixed(2)} L`;
  }
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}
