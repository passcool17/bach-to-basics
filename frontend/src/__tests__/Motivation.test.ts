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

import { isAssistedRun, starsForRun } from "../utils/motivation";

describe("wrong keys lower accuracy", () => {
  it("counts wrong presses in the denominator", () => {
    expect(accuracyFor(20, 20, 0)).toBe(100);
    expect(accuracyFor(20, 20, 5)).toBe(80); // 20 / 25
    expect(accuracyFor(10, 20, 10)).toBe(33); // 10 / 30
    expect(accuracyFor(0, 0, 0)).toBe(0);
    expect(accuracyFor(0, 0, 3)).toBe(0);
  });
  it("never gives 100 % when a wrong key was pressed", () => {
    expect(accuracyFor(300, 300, 1)).toBe(99);
    expect(starsFor(accuracyFor(300, 300, 1))).toBe(3);
  });
});

describe("assisted mode caps stars and crown", () => {
  const both = new Set(["left", "right"]);
  it("detects each assisted condition", () => {
    expect(isAssistedRun({ hands: both, tempoMultiplier: 1, waitMode: false })).toBe(false);
    expect(isAssistedRun({ hands: new Set(["right"]), tempoMultiplier: 1, waitMode: false })).toBe(
      true
    );
    expect(isAssistedRun({ hands: new Set(["left"]), tempoMultiplier: 1, waitMode: false })).toBe(
      true
    );
    expect(isAssistedRun({ hands: both, tempoMultiplier: 0.75, waitMode: false })).toBe(true);
    expect(isAssistedRun({ hands: both, tempoMultiplier: 0.5, waitMode: false })).toBe(true);
    expect(isAssistedRun({ hands: both, tempoMultiplier: 1, waitMode: true })).toBe(true);
  });
  it("full play can earn 3 stars and the crown", () => {
    expect(starsForRun(100, false)).toEqual({ stars: 3, crown: true, capped: false });
    expect(starsForRun(95, false)).toEqual({ stars: 3, crown: false, capped: false });
  });
  it("assisted play stops at 2 stars and never gets the crown", () => {
    expect(starsForRun(100, true)).toEqual({ stars: 2, crown: false, capped: true });
    expect(starsForRun(95, true)).toEqual({ stars: 2, crown: false, capped: true });
    expect(starsForRun(85, true)).toEqual({ stars: 2, crown: false, capped: false });
    expect(starsForRun(65, true)).toEqual({ stars: 1, crown: false, capped: false });
  });
  it("stores the capped result and never lowers an earlier 3-star crown record", () => {
    const s = memory();
    recordCompletion(run("a", 100, 900), SONGS, s, day(1));
    const assisted = recordCompletion({ ...run("a", 100, 500), assisted: true }, SONGS, s, day(1));
    expect(assisted).toMatchObject({ stars: 2, crown: false });
    expect(readRecords(s).a).toEqual({ stars: 3, crown: true, accuracy: 100, score: 900 });
    const s2 = memory();
    const first = recordCompletion({ ...run("b", 100, 400), assisted: true }, SONGS, s2, day(1));
    expect(first).toMatchObject({ stars: 2, crown: false });
    expect(readRecords(s2).b).toMatchObject({ stars: 2, crown: false });
    recordCompletion(run("b", 100, 800), SONGS, s2, day(1));
    expect(readRecords(s2).b).toMatchObject({ stars: 3, crown: true });
  });
});
