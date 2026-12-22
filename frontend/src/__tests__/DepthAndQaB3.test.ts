import { describe, it, expect } from "vitest";
import {
  SILHOUETTE_LAYERS,
  comboGlowStrength,
  easeTo,
  farParticleKind,
  layerDrift,
  silhouetteTint,
} from "../utils/skyDepth";
import { BUILTIN_SONGS, songCardCredit } from "../songs/builtinSongs";

describe("background depth helpers", () => {
  it("has 2-3 parallax layers, far ones slower and higher", () => {
    expect(SILHOUETTE_LAYERS.length).toBeGreaterThanOrEqual(2);
    expect(SILHOUETTE_LAYERS.length).toBeLessThanOrEqual(3);
    for (let i = 1; i < SILHOUETTE_LAYERS.length; i++) {
      expect(SILHOUETTE_LAYERS[i].speed).toBeGreaterThan(SILHOUETTE_LAYERS[i - 1].speed);
      expect(SILHOUETTE_LAYERS[i].y).toBeGreaterThan(SILHOUETTE_LAYERS[i - 1].y);
    }
    // silhouettes stay in the lower part of the sky
    for (const l of SILHOUETTE_LAYERS) expect(l.y).toBeGreaterThan(0.5);
  });
  it("reduced motion stops the drift", () => {
    expect(layerDrift(10, 5, true)).toBe(0);
    expect(layerDrift(10, 5, false)).toBe(50);
    expect(easeTo(0, 1, 0.1, true)).toBe(1);
    const e = easeTo(0, 1, 0.1, false);
    expect(e).toBeGreaterThan(0);
    expect(e).toBeLessThan(1);
  });
  it("tints silhouettes by time of day and picks far particles by weather", () => {
    const tints = (["dawn", "day", "dusk", "night"] as const).map(
      (b) => silhouetteTint(b, "clear").rgb
    );
    expect(new Set(tints).size).toBe(4);
    expect(farParticleKind("night", "clear")).toBe("stars");
    expect(farParticleKind("day", "snow")).toBe("snow");
    expect(farParticleKind("day", "rain")).toBe("rain");
    expect(farParticleKind("day", "clear")).toBe("dust");
  });
  it("horizon glow follows the combo from 0 to 1", () => {
    expect(comboGlowStrength(0)).toBe(0);
    expect(comboGlowStrength(10)).toBeCloseTo(1 / 3);
    expect(comboGlowStrength(30)).toBe(1);
    expect(comboGlowStrength(60)).toBe(1);
  });
});

describe("home song cards (QA 2026-12-22)", () => {
  it("cards 1 and 2 show a credit, never a difficulty", () => {
    const [a, b] = BUILTIN_SONGS;
    expect(songCardCredit(a)).toBe("1 · PassCool");
    expect(songCardCredit(b)).toBe("2 · Traditional");
    for (const s of BUILTIN_SONGS) expect(songCardCredit(s)).not.toMatch(/Easy|Facile/);
    expect(songCardCredit({ order: 5 })).toBe("5");
  });
  it("shortens long composer names so phone cards do not truncate", () => {
    const long = BUILTIN_SONGS.filter((s) =>
      /Ludwig van Beethoven|James Lord Pierpont/.test(s.composer ?? "")
    );
    expect(long.length).toBeGreaterThan(0);
    for (const s of long) expect(songCardCredit(s).length).toBeLessThanOrEqual(20);
  });
});
