/**
 * Motivation features (all local, localStorage only): 1-3 stars + crown and best
 * score per built-in song, daily streak and goal, difficulty-tier completion.
 * Pure functions over a key/value store so they can be unit tested.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SongRecord {
  stars: number;
  crown: boolean;
  accuracy: number;
  score: number;
}

import { profileKey } from "./profiles";

export const RECORDS_KEY = "piano-hero-records";
export const DAYS_KEY = "piano-hero-days";
export const TIERS_KEY = "piano-hero-tiers";
export const DAILY_GOAL = 3;
export const MAX_STARS_PER_SONG = 3;

/** 1 star from 60 % accuracy, 2 from 80 %, 3 from 92 % */
export function starsFor(accuracy: number): number {
  return accuracy >= 92 ? 3 : accuracy >= 80 ? 2 : accuracy >= 60 ? 1 : 0;
}

/** Whole percent of the song's notes that were hit; 100 only when every note was */
export function accuracyFor(hits: number, total: number, wrong = 0): number {
  const attempts = total + Math.max(0, wrong);
  if (attempts <= 0) return 0;
  if (hits >= attempts) return 100;
  return Math.min(99, Math.max(0, Math.floor((hits / attempts) * 100)));
}

export const ASSISTED_MAX_STARS = 2;

/**
 * Assisted play: one hand only, speed below 100 %, or wait mode on.
 * Assisted runs can earn 2 stars at most, never the 3rd star or the crown.
 */
export function isAssistedRun(run: {
  hands?: { size: number } | readonly string[] | null;
  tempoMultiplier?: number;
  waitMode?: boolean;
}): boolean {
  const h = run.hands;
  const handCount = !h ? 2 : "size" in h ? h.size : h.length;
  const speed = run.tempoMultiplier ?? 1;
  return handCount < 2 || speed < 0.999 || !!run.waitMode;
}

/** Stars and crown for one run, with the assisted-mode cap applied */
export function starsForRun(
  accuracy: number,
  assisted: boolean
): { stars: number; crown: boolean; capped: boolean } {
  const raw = starsFor(accuracy);
  const stars = assisted ? Math.min(ASSISTED_MAX_STARS, raw) : raw;
  const crown = !assisted && accuracy >= 100;
  return { stars, crown, capped: assisted && (raw > ASSISTED_MAX_STARS || accuracy >= 100) };
}

export function defaultStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(store: KeyValueStore | null, key: string, fallback: T): T {
  try {
    const v: unknown = JSON.parse(store?.getItem(key) ?? "null");
    if (v === null || typeof v !== "object" || Array.isArray(v) !== Array.isArray(fallback))
      return fallback;
    return v as T;
  } catch {
    return fallback;
  }
}

function writeJson(store: KeyValueStore | null, key: string, value: unknown): void {
  try {
    store?.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: keep playing */
  }
}

export function readRecords(store = defaultStore()): Record<string, SongRecord> {
  return readJson<Record<string, SongRecord>>(store, profileKey(RECORDS_KEY, store), {});
}

export function totalStars(ids: string[], records: Record<string, SongRecord>): number {
  return ids.reduce((n, id) => n + Math.min(MAX_STARS_PER_SONG, records[id]?.stars ?? 0), 0);
}

/** Local calendar date, YYYY-MM-DD */
export function localDate(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return now.getFullYear() + "-" + p(now.getMonth() + 1) + "-" + p(now.getDate());
}

function dayBefore(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return localDate(new Date(y, m - 1, d - 1, 12));
}

/** date -> songs completed that day */
type Days = Record<string, number>;

/** Days in a row with a completed song, ending today (or yesterday: not lost yet) */
export function dailyProgress(store = defaultStore(), now = new Date()) {
  const days = readJson<Days>(store, profileKey(DAYS_KEY, store), {});
  const today = localDate(now);
  let d = days[today] ? today : dayBefore(today);
  let streak = 0;
  while (days[d]) {
    streak++;
    d = dayBefore(d);
  }
  return { streak, today: days[today] ?? 0, goal: DAILY_GOAL };
}

export function celebratedTiers(store = defaultStore()): string[] {
  return readJson<string[]>(store, profileKey(TIERS_KEY, store), []);
}

export interface Completion {
  record: SongRecord;
  /** This run earned these stars / crown */
  stars: number;
  crown: boolean;
  newBest: boolean;
  /** Tier completed for the first time by this run */
  newTier: string | null;
}

/** Record one finished run of a built-in song (play mode only; never Demo). */
export function recordCompletion(
  run: {
    songId: string;
    accuracy: number;
    score: number;
    previousScore?: number;
    assisted?: boolean;
  },
  songs: { id: string; difficulty: string }[],
  store = defaultStore(),
  now = new Date()
): Completion {
  const records = readRecords(store);
  const prev = records[run.songId];
  const { stars, crown } = starsForRun(run.accuracy, !!run.assisted);
  const previousScore = Math.max(prev?.score ?? 0, run.previousScore ?? 0);
  const record: SongRecord = {
    stars: Math.max(prev?.stars ?? 0, stars),
    crown: !!prev?.crown || crown,
    accuracy: Math.max(prev?.accuracy ?? 0, run.accuracy),
    score: Math.max(previousScore, run.score),
  };
  records[run.songId] = record;
  writeJson(store, profileKey(RECORDS_KEY, store), records);

  const days = readJson<Days>(store, profileKey(DAYS_KEY, store), {});
  const today = localDate(now);
  days[today] = (days[today] ?? 0) + 1;
  writeJson(store, profileKey(DAYS_KEY, store), days);

  let newTier: string | null = null;
  const tier = songs.find((s) => s.id === run.songId)?.difficulty;
  const done = celebratedTiers(store);
  if (
    tier &&
    !done.includes(tier) &&
    songs.filter((s) => s.difficulty === tier).every((s) => (records[s.id]?.stars ?? 0) >= 1)
  ) {
    newTier = tier;
    writeJson(store, profileKey(TIERS_KEY, store), [...done, tier]);
  }
  return {
    record,
    stars,
    crown,
    newBest: previousScore > 0 && run.score > previousScore,
    newTier,
  };
}
