/**
 * Two local profiles, "pascal" (default) and "camille" (Piano Hero 37).
 * Only the active profile id is stored; Pascal keeps the original, unprefixed
 * motivation keys (records, days, tiers, per-song best), so no existing progress
 * is lost. Camille gets her own keys with a ":camille" suffix and starts clean.
 * localStorage only.
 */
interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type ProfileId = "pascal" | "camille";
export const PROFILES: ProfileId[] = ["pascal", "camille"];
export const PROFILE_KEY = "piano-hero-profile";
export const PROFILE_EVENT = "piano-hero-profile";
export const PROFILE_LABEL: Record<ProfileId, string> = { pascal: "Pascal", camille: "Camille" };

function store(s?: KeyValueStore | null): KeyValueStore | null {
  if (s !== undefined) return s;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function activeProfile(s?: KeyValueStore | null): ProfileId {
  try {
    return store(s)?.getItem(PROFILE_KEY) === "camille" ? "camille" : "pascal";
  } catch {
    return "pascal";
  }
}

export function setActiveProfile(p: ProfileId, s?: KeyValueStore | null): void {
  try {
    store(s)?.setItem(PROFILE_KEY, p === "camille" ? "camille" : "pascal");
  } catch {
    /* ignore */
  }
  try {
    if (s === undefined && typeof window !== "undefined")
      window.dispatchEvent(new Event(PROFILE_EVENT));
  } catch {
    /* ignore */
  }
}

/** Storage key of a motivation entry for the active profile */
export function profileKey(base: string, s?: KeyValueStore | null): string {
  return activeProfile(s) === "camille" ? base + ":camille" : base;
}
