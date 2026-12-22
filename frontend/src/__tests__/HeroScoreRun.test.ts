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
const { BUILTIN_SONGS } = await import("../songs/builtinSongs");
const { readRecords } = await import("../utils/motivation");

vi.spyOn(
  syncEngine.audio as unknown as { playMissThud: () => void },
  "playMissThud"
).mockImplementation(() => {});

const song = BUILTIN_SONGS[0];
const NOTES = [60, 62, 64, 65].map((midi, i) => ({
  id: "n" + i,
  midi,
  pitch: "",
  startTick: i * 480,
  durationTick: 480,
  startSeconds: 1 + i,
  endSeconds: 1.5 + i,
  hand: i < 2 ? "left" : "right",
  finger: null,
  velocity: 80,
  channel: 0,
}));

function setState(seconds: number, status: string) {
  const st = syncEngine.state as unknown as { currentSeconds: number; status: string };
  st.currentSeconds = seconds;
  st.status = status;
}

/** Play the 4 notes perfectly; `wrong` extra wrong keys in between */
function playRun(wrong: number) {
  heroScore.resetRun();
  setState(0, "stopped");
  bus.emit("transport:stateChange", { status: "playing", seconds: 0 });
  for (let i = 0; i < NOTES.length; i++) {
    setState(NOTES[i].startSeconds, "playing");
    bus.emit("transport:tick", { seconds: NOTES[i].startSeconds, tick: 0 });
    bus.emit("input:note:on", { midi: NOTES[i].midi, audition: false } as never);
    if (i < wrong) bus.emit("input:note:on", { midi: 61, audition: false } as never);
  }
  setState(6, "playing");
  bus.emit("transport:tick", { seconds: 6, tick: 0 });
  setState(6, "stopped");
  bus.emit("transport:stateChange", { status: "stopped", seconds: 6 });
  return heroScore.state.result!;
}

function settings(hands: string[], tempo: number, wait: boolean) {
  const s = useAppStore.getState();
  useAppStore.setState({
    tempoMultiplier: tempo,
    waitMode: wait,
    settings: { ...s.settings, activeHands: new Set(hands) as Set<"left" | "right"> },
  });
  (syncEngine.state as unknown as { waitMode: boolean }).waitMode = wait;
}

describe("HeroScore results", () => {
  beforeEach(() => {
    mem.clear();
    useAppStore.setState({
      document: {
        id: "doc1",
        title: song.title,
        sourceType: "midi",
        musicXml: null,
        midiBuffer: null,
        notes: NOTES,
        tempoMap: [],
        timeSignatures: [],
        totalDuration: 6,
        ppq: 480,
        keySignature: null,
        youtubeId: null,
        youtubeSyncOffset: 0,
      } as never,
    });
    settings(["left", "right"], 1, false);
  });

  it("full play with every note hit: 100 %, 3 stars, crown", () => {
    const r = playRun(0);
    expect(r).toMatchObject({ hits: 4, accuracy: 100, stars: 3, crown: true, assisted: false });
  });

  it("wrong keys lower the accuracy below 100 %", () => {
    const r = playRun(1);
    expect(r.hits).toBe(4);
    expect(r.accuracy).toBe(80); // 4 / (4 + 0 + 1)
    expect(r.crown).toBe(false);
  });

  it.each([
    ["right hand only", ["right"], 1, false],
    ["left hand only", ["left"], 1, false],
    ["speed 75 %", ["left", "right"], 0.75, false],
    ["wait mode", ["left", "right"], 1, true],
  ])("assisted (%s): at most 2 stars, no crown, note flag", (_n, hands, tempo, wait) => {
    settings(hands as string[], tempo as number, wait as boolean);
    // one-hand runs only have that hand's targets: play them all
    heroScore.resetRun();
    setState(0, "stopped");
    bus.emit("transport:stateChange", { status: "playing", seconds: 0 });
    for (const n of NOTES) {
      if (!(hands as string[]).includes(n.hand)) continue;
      setState(n.startSeconds, "playing");
      bus.emit("input:note:on", { midi: n.midi, audition: false } as never);
    }
    setState(6, "playing");
    bus.emit("transport:tick", { seconds: 6, tick: 0 });
    setState(6, "stopped");
    bus.emit("transport:stateChange", { status: "stopped", seconds: 6 });
    const r = heroScore.state.result!;
    expect(r.accuracy).toBe(100);
    expect(r.assisted).toBe(true);
    expect(r.stars).toBe(2);
    expect(r.crown).toBe(false);
    expect(readRecords()[song.id]).toMatchObject({ stars: 2, crown: false });
  });

  it("an assisted 2-star run never lowers a stored 3-star crown", () => {
    playRun(0);
    expect(readRecords()[song.id]).toMatchObject({ stars: 3, crown: true });
    settings(["left", "right"], 0.5, false);
    const r = playRun(0);
    expect(r).toMatchObject({ stars: 2, crown: false, assisted: true });
    expect(readRecords()[song.id]).toMatchObject({ stars: 3, crown: true });
  });
});
