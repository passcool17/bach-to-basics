import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
(globalThis as unknown as { window: unknown }).window = globalThis;

const { heroScore } = await import("../engine/HeroScore");
const { useAppStore } = await import("../store/useAppStore");
const { syncEngine } = await import("../engine/SyncEngine");
const bus = (await import("../engine/EventBus")).default;

vi.spyOn(
  syncEngine.audio as unknown as { playMissThud: () => void },
  "playMissThud"
).mockImplementation(() => {});

type Target = { id: string; hit: boolean; missed: boolean };
const targets = () => (heroScore as unknown as { targets: Target[] }).targets;

function clock(seconds: number, status = "playing") {
  const st = syncEngine.state as unknown as { currentSeconds: number; status: string };
  st.currentSeconds = seconds;
  st.status = status;
  bus.emit("transport:tick", { seconds, tick: 0 });
}

describe("Repeated notes 268 ms apart (#31 He's a Pirate, intermediate)", () => {
  const starts = [0, 1, 2, 3, 4].map((i) => 1 + i * 0.268);
  beforeEach(() => {
    mem.clear();
    const s = useAppStore.getState();
    const notes = starts.map((start, i) => ({
      id: "r" + i,
      midi: 62,
      pitch: "",
      startTick: i * 240,
      durationTick: 200,
      startSeconds: start,
      endSeconds: start + 0.2,
      hand: "right",
      finger: null,
      velocity: 80,
      channel: 0,
    }));
    useAppStore.setState({
      document: {
        id: "doc-repeat",
        title: "Repeat test",
        sourceType: "midi",
        musicXml: null,
        notes,
        totalDuration: 10,
      } as never,
      tempoMultiplier: 1,
      waitMode: false,
      settings: { ...s.settings, activeHands: new Set(["left", "right"]), transposeSemitones: 0 },
    });
    (syncEngine.state as unknown as { waitMode: boolean }).waitMode = false;
    bus.emit("document:loaded", {} as never);
    heroScore.resetRun();
    clock(0, "stopped");
    bus.emit("transport:stateChange", { status: "playing", seconds: 0 });
  });

  for (const offset of [0.15, 0, -0.1, -0.25]) {
    const label = (offset >= 0 ? "+" : "") + Math.round(offset * 1000) + " ms";
    it("each press at " + label + " is credited to its own note", () => {
      starts.forEach((start, i) => {
        clock(start + offset);
        bus.emit("input:note:on", { midi: 62, audition: false } as never);
        expect(targets().map((t) => t.hit)).toEqual(starts.map((_, k) => k <= i));
        expect(heroScore.state.lastJudge?.kind).not.toBe("miss");
      });
      expect(heroScore.state.hits).toBe(starts.length);
      expect(heroScore.state.wrong).toBe(0);
    });
  }

  it("skips an older note that is already outside the window", () => {
    // 340 ms after the first note, 72 ms after the second
    const st = syncEngine.state as unknown as { currentSeconds: number; status: string };
    st.currentSeconds = starts[0] + 0.34;
    st.status = "playing";
    bus.emit("input:note:on", { midi: 62, audition: false } as never);
    expect(targets().map((t) => t.hit)).toEqual([false, true, false, false, false]);
  });
});
