import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
(globalThis as unknown as { window: unknown }).window = globalThis;

const { heroScore, multiplierFor, HERO_POINTS } = await import("../engine/HeroScore");
const { useAppStore } = await import("../store/useAppStore");
const { syncEngine } = await import("../engine/SyncEngine");
const bus = (await import("../engine/EventBus")).default;
const { accuracyFor } = await import("../utils/motivation");

vi.spyOn(
  syncEngine.audio as unknown as { playMissThud: () => void },
  "playMissThud"
).mockImplementation(() => {});

// 40 notes, one per second starting at 1 s, alternating C4 D4 E4 F4
const MIDIS = [60, 62, 64, 65];
const NOTES = Array.from({ length: 40 }, (_, i) => ({
  id: "n" + i,
  midi: MIDIS[i % 4],
  pitch: "",
  startTick: i * 480,
  durationTick: 480,
  startSeconds: 1 + i,
  endSeconds: 1.5 + i,
  hand: "right",
  finger: null,
  velocity: 80,
  channel: 0,
}));

function setState(seconds: number, status: string) {
  const st = syncEngine.state as unknown as { currentSeconds: number; status: string };
  st.currentSeconds = seconds;
  st.status = status;
}
function start() {
  heroScore.resetRun();
  setState(0, "stopped");
  bus.emit("transport:stateChange", { status: "playing", seconds: 0 });
}
function hit(i: number, late = 0) {
  const t = NOTES[i].startSeconds + late;
  setState(t, "playing");
  bus.emit("input:note:on", { midi: NOTES[i].midi, audition: false } as never);
}
function wrong() {
  bus.emit("input:note:on", { midi: 61, audition: false } as never);
}

describe("Scoring juice logic", () => {
  beforeEach(() => {
    mem.clear();
    const s = useAppStore.getState();
    useAppStore.setState({
      document: {
        id: "doc-juice",
        title: "Juice test",
        sourceType: "midi",
        musicXml: null,
        notes: NOTES,
        totalDuration: 45,
      } as never,
      tempoMultiplier: 1,
      waitMode: false,
      settings: { ...s.settings, activeHands: new Set(["left", "right"]), transposeSemitones: 0 },
    });
    (syncEngine.state as unknown as { waitMode: boolean }).waitMode = false;
    bus.emit("document:loaded", {} as never);
  });

  it("multiplier thresholds: x1 0-9, x2 10-19, x3 20-29, x4 30+", () => {
    expect([0, 9, 10, 19, 20, 29, 30, 45].map(multiplierFor)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("points use the multiplier reached by the streak and flag level-ups", () => {
    start();
    for (let i = 0; i < 9; i++) hit(i);
    expect(heroScore.state.multiplier).toBe(1);
    expect(heroScore.state.score).toBe(9 * HERO_POINTS.perfect);
    hit(9);
    expect(heroScore.state.multiplier).toBe(2);
    expect(heroScore.state.lastJudge?.levelUp).toBe(true);
    expect(heroScore.state.lastJudge?.points).toBe(HERO_POINTS.perfect * 2);
    expect(heroScore.state.score).toBe(9 * 100 + 200);
    for (let i = 10; i < 20; i++) hit(i);
    expect(heroScore.state.multiplier).toBe(3);
    for (let i = 20; i < 30; i++) hit(i);
    expect(heroScore.state.multiplier).toBe(4);
    expect(heroScore.state.lastJudge?.midi).toBe(NOTES[29].midi);
  });

  it("a wrong key breaks the combo and resets the multiplier; a miss at streak 0 is not a break", () => {
    start();
    for (let i = 0; i < 12; i++) hit(i);
    expect(heroScore.state.multiplier).toBe(2);
    const before = heroScore.state.breakId;
    wrong();
    expect(heroScore.state.streak).toBe(0);
    expect(heroScore.state.multiplier).toBe(1);
    expect(heroScore.state.breakId).toBe(before + 1);
    expect(heroScore.state.lastJudge?.broke).toBe(true);
    expect(heroScore.state.bestStreak).toBe(12);
    wrong();
    expect(heroScore.state.breakId).toBe(before + 1);
    expect(heroScore.state.lastJudge?.broke).toBe(false);
  });

  it("grades follow the timing windows: perfect 90 ms, good 180 ms, ok 320 ms", () => {
    start();
    hit(0, 0.05);
    expect(heroScore.state.lastJudge?.kind).toBe("perfect");
    hit(1, 0.15);
    expect(heroScore.state.lastJudge?.kind).toBe("good");
    hit(2, 0.25);
    expect(heroScore.state.lastJudge?.kind).toBe("ok");
    expect(heroScore.state.grades).toMatchObject({ perfect: 1, good: 1, ok: 1 });
    expect(heroScore.state.lastJudge?.points).toBe(HERO_POINTS.ok);
  });

  it("accuracy counts hits against missed notes and wrong keys", () => {
    expect(accuracyFor(10, 10, 0)).toBe(100);
    expect(accuracyFor(5, 10, 0)).toBe(50);
    expect(accuracyFor(8, 10, 2)).toBe(66);
  });

  it("end result reports grades, best combo and a new record only when the previous record is beaten", () => {
    const run = (n: number) => {
      start();
      for (let i = 0; i < n; i++) hit(i);
      setState(44.8, "playing");
      bus.emit("transport:tick", { seconds: 44.8, tick: 0 });
      setState(44.8, "stopped");
      bus.emit("transport:stateChange", { status: "stopped", seconds: 44.8 });
      return heroScore.state.result!;
    };
    const first = run(10);
    expect(first.newBest).toBe(false); // first completed run: no previous record
    expect(first.bestStreak).toBe(10);
    expect(first.grades.perfect).toBe(10);
    expect(first.grades.miss).toBe(30);
    const lower = run(5);
    expect(lower.newBest).toBe(false);
    const better = run(20);
    expect(better.newBest).toBe(true);
    expect(better.score).toBeGreaterThan(first.score);
    expect(better.accuracy).toBeGreaterThan(first.accuracy);
  });
});
