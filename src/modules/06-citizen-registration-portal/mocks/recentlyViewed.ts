/**
 * Recently-viewed unit tracking — ownership-scoped per citizen (F06-004/005
 * convention), backed by localStorage rather than the shared mockApi/db
 * engine. This is deliberate, not a shortcut: even a real BHMS would track
 * "recently viewed" client-side (or via a lightweight endpoint keyed to the
 * session), not through the transactional data store.
 */
const STORAGE_PREFIX = "bda-hms:recently-viewed:";
const MAX_ENTRIES = 8;

export function getRecentlyViewed(citizenId: string): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + citizenId);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function recordUnitView(citizenId: string, unitId: string): void {
  try {
    const current = getRecentlyViewed(citizenId).filter((id) => id !== unitId);
    const next = [unitId, ...current].slice(0, MAX_ENTRIES);
    localStorage.setItem(STORAGE_PREFIX + citizenId, JSON.stringify(next));
  } catch {
    // localStorage unavailable (private browsing, etc.) — recently-viewed is a nice-to-have, fail silently.
  }
}
