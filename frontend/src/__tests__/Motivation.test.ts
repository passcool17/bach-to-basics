import { describe, expect, it } from "vitest";
import {
  accuracyFor,
  celebratedTiers,
  dailyProgress,
  localDate,
  readRecords,
  recordCompletion,
  starsFor,
  totalStars,
  type KeyValueStore,
} from "../utils/motivation";

function memory(): KeyValueStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}
const SONGS = [
  { id: "a", difficulty: "very-easy" },
  { id: "b", difficulty: "very-easy" },
  { id: "c", difficulty: "easy" },
];
const day = (d: number, h = 12) => new Date(2026, 11, d, h);
const run = (songId: string, accuracy: number, score: number) => ({ songId, accuracy, score });

describe("stars and crown", () => {
  it("uses the 60 / 80 / 92 % thresholds", () => {
    expect([0, 59, 60, 79, 80, 91, 92, 100].map(starsFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });
  it("gives 100 % only when every note was hit", () => {
    expect(accuracyFor(199, 200)).toBe(99);
    expect(accuracyFor(200, 200)).toBe(100);
    expect(accuracyFor(0, 0)).toBe(0);
  });
  it("keeps the best of each value per song", () => {
    const s = memory();
    const first = recordCompletion(run("a", 100, 900), SONGS, s, day(1));
    expect(first).toMatchObject({ stars: 3, crown: true, newBest: false });
    const worse = recordCompletion(run("a", 65, 100), SONGS, s, day(1));
    expect(worse).toMatchObject({ stars: 1, crown: false, newBest: false });
    expect(readRecords(s).a).toEqual({ stars: 3, crown: true, accuracy: 100, score: 900 });
    expect(recordCompletion(run("a", 90, 1000), SONGS, s, day(1)).newBest).toBe(true);
    expect(totalStars(["a", "b"], readRecords(s))).toBe(3);
  });
  it("survives a broken or missing store", () => {
    const s = memory();
    s.setItem("piano-hero-records", "{oops");
    expect(readRecords(s)).toEqual({});
    expect(() => recordCompletion(run("a", 70, 1), SONGS, null, day(1))).not.toThrow();
  });
});

describe("daily streak and goal", () => {
  it("uses the local calendar date", () => {
    expect(localDate(day(5, 23))).toBe("2026-12-05");
  });
  it("counts today's songs and days in a row, across a month change", () => {
    const s = memory();
    recordCompletion(run("a", 70, 1), SONGS, s, new Date(2026, 10, 30, 23));
    recordCompletion(run("a", 70, 1), SONGS, s, day(1));
    recordCompletion(run("b", 70, 1), SONGS, s, day(1));
    expect(dailyProgress(s, day(1))).toEqual({ streak: 2, today: 2, goal: 3 });
    // Not played yet today: the streak is not lost until the day ends
    expect(dailyProgress(s, day(2))).toEqual({ streak: 2, today: 0, goal: 3 });
    expect(dailyProgress(s, day(3))).toEqual({ streak: 0, today: 0, goal: 3 });
  });
});

describe("tier completion", () => {
  it("fires once, when every song of the tier has a star", () => {
    const s = memory();
    expect(recordCompletion(run("a", 70, 1), SONGS, s).newTier).toBeNull();
    expect(recordCompletion(run("b", 40, 1), SONGS, s).newTier).toBeNull();
    expect(recordCompletion(run("b", 60, 1), SONGS, s).newTier).toBe("very-easy");
    expect(recordCompletion(run("b", 99, 2), SONGS, s).newTier).toBeNull();
    expect(celebratedTiers(s)).toEqual(["very-easy"]);
  });
});
