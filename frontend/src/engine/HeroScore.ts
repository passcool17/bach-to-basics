/**
 * Guitar Hero-style score for the piano game (Pascal, Dec 22, 2026).
 *
 *  - The player's target notes are the song notes of the active hand(s). In
 *    "Jouer" (play) mode they only sound when the player plays them; missed ones
 *    stay silent. In "Écoute" (listen) mode the whole song plays by itself.
 *  - Normal play: Parfait (+100 x mult) within 90 ms, Bien (+70) within 180 ms,
 *    OK (+40) within 320 ms of the note's start; a note not played in time, or a
 *    wrong key, is Raté and resets the streak.
 *  - Wait mode (Attente): the requested note always counts (Parfait if played
 *    quickly, else Bien) and builds the streak; a wrong key is Raté.
 *  - Multiplier: x1 (0-9 streak), x2 (10-19), x3 (20-29), x4 (30+).
 *  - Personal best per song in localStorage.
 */
import bus from "./EventBus";
import { syncEngine } from "./SyncEngine";
import { useAppStore } from "../store/useAppStore";
import { songFingerprint } from "../utils/bestScores";
import { BUILTIN_SONGS, builtinSongByTitle } from "../songs/builtinSongs";
import { accuracyFor, isAssistedRun, recordCompletion, starsForRun } from "../utils/motivation";
import { profileKey } from "../utils/profiles";
import type { NoteEvent } from "@bach-to-basics/shared";

export type Judgement = "perfect" | "good" | "ok" | "miss";

export const HERO_POINTS: Record<Judgement, number> = { perfect: 100, good: 70, ok: 40, miss: 0 };
const PERFECT_S = 0.09;
const GOOD_S = 0.18;
const OK_S = 0.32;
const EARLY_WAIT_S = 0.25;
const BEST_PREFIX = "piano-hero-gh-best-";
const MODE_KEY = "piano-hero-play-mode";

export interface HeroResult {
  score: number;
  bestStreak: number;
  hits: number;
  total: number;
  accuracy: number; // 0-100
  stars: number; // 0-3
  crown: boolean; // every note hit
  best: number;
  newBest: boolean;
  songId: string | null; // built-in song, else null
  newTier: string | null; // difficulty tier completed by this run
  grades: Record<Judgement, number>; // hits per grade (miss includes wrong keys)
  assisted: boolean; // one hand, speed < 100 %, or wait mode during the run
}

export interface HeroState {
  score: number;
  streak: number;
  bestStreak: number;
  multiplier: number;
  hits: number;
  wrong: number;
  missed: number;
  played: number;
  listen: boolean;
  lastJudge: {
    kind: Judgement;
    at: number;
    id: number;
    /** Key played (transposed MIDI), null for a note that went by unplayed */
    midi: number | null;
    /** Points earned by this hit (0 for a miss) */
    points: number;
    /** The streak was above 0 and this miss broke it */
    broke: boolean;
    /** This hit raised the multiplier */
    levelUp: boolean;
  } | null;
  multBump: number;
  /** Hits per grade in the current run */
  grades: Record<Judgement, number>;
  /**
   * Recent judgements, oldest first (last 16). A chord judges several notes
   * before React renders, so lastJudge alone would lose all but the last one;
   * the +points popups read every entry newer than the last one they showed.
   */
  judges: NonNullable<HeroState["lastJudge"]>[];
  /** Increments on each miss that breaks a streak above 0 */
  breakId: number;
  result: HeroResult | null;
}

interface Target {
  id: string;
  midi: number; // transposed, as the player must play it
  start: number;
  hit: boolean;
  missed: boolean;
}

export function multiplierFor(streak: number): number {
  if (streak >= 30) return 4;
  if (streak >= 20) return 3;
  if (streak >= 10) return 2;
  return 1;
}

function readListen(): boolean {
  try {
    return localStorage.getItem(MODE_KEY) === "listen";
  } catch {
    return false;
  }
}

class HeroScore {
  private targets: Target[] = [];
  private songKey = "";
  private docId: string | null = null;
  private lastSeconds = 0;
  private wasRunning = false;
  /** Assisted at any moment of the current run (settings can change mid-song) */
  private assistedRun = false;

  private assistedNow(): boolean {
    const st = useAppStore.getState();
    return isAssistedRun({
      hands: st.settings.activeHands,
      tempoMultiplier: st.tempoMultiplier,
      waitMode: st.waitMode || syncEngine.state.waitMode,
    });
  }

  private noteAssistance() {
    if (this.running() && this.assistedNow()) this.assistedRun = true;
  }
  private judgeId = 0;
  private listeners = new Set<() => void>();
  state: HeroState = {
    score: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    hits: 0,
    wrong: 0,
    missed: 0,
    played: 0,
    listen: readListen(),
    lastJudge: null,
    judges: [],
    multBump: 0,
    grades: { perfect: 0, good: 0, ok: 0, miss: 0 },
    breakId: 0,
    result: null,
  };

  constructor() {
    syncEngine.heroListen = this.state.listen;
    bus.on("document:loaded", () => this.loadSong());
    bus.on("transport:tick", ({ seconds }) => this.onTick(seconds));
    bus.on("transport:seek", () => {
      this.lastSeconds = syncEngine.state.currentSeconds;
      this.rearm();
    });
    bus.on("transport:stateChange", ({ status, seconds }) => this.onState(status, seconds));
    bus.on("transport:ended", () => {
      if (this.wasRunning && this.state.played > 0 && !this.state.listen) this.finish();
      this.wasRunning = false;
      this.lastSeconds = 0;
    });
    bus.on("input:note:on", ({ midi, audition, seconds }) => {
      if (!audition) this.onInput(midi, seconds);
    });
    useAppStore.subscribe((s, prev) => {
      if (s.document !== prev.document) this.loadSong();
      if (s.settings.transposeSemitones !== prev.settings.transposeSemitones) this.loadSong(true);
      if (s.settings.activeHands !== prev.settings.activeHands) this.loadSong(true);
      this.noteAssistance();
    });
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.state = { ...this.state };
    for (const fn of this.listeners) fn();
  }

  setListen(listen: boolean) {
    this.state.listen = listen;
    syncEngine.heroListen = listen;
    try {
      localStorage.setItem(MODE_KEY, listen ? "listen" : "play");
    } catch {
      /* ignore */
    }
    this.emit();
  }

  dismissResult() {
    if (!this.state.result) return;
    this.state.result = null;
    this.emit();
  }

  /** Start a fresh run (called when playback starts from the beginning). */
  resetRun() {
    Object.assign(this.state, {
      score: 0,
      streak: 0,
      bestStreak: 0,
      multiplier: 1,
      hits: 0,
      wrong: 0,
      missed: 0,
      played: 0,
      lastJudge: null,
      result: null,
      grades: { perfect: 0, good: 0, ok: 0, miss: 0 },
      judges: [],
    });
    for (const t of this.targets) {
      t.hit = false;
      t.missed = false;
    }
    this.assistedRun = this.assistedNow();
    this.emit();
  }

  private loadSong(keepRun = false) {
    const doc = useAppStore.getState().document;
    if (!doc) {
      this.targets = [];
      this.docId = null;
      return;
    }
    const { transposeSemitones, activeHands } = useAppStore.getState().settings;
    const hands = activeHands ?? new Set(["left", "right"]);
    this.docId = doc.id;
    this.songKey = songFingerprint(doc.notes);
    this.targets = doc.notes
      .filter((n: NoteEvent) => n.hand === "unknown" || hands.has(n.hand as "left" | "right"))
      .map((n: NoteEvent) => ({
        id: n.id,
        midi: Math.max(21, Math.min(108, n.midi + (transposeSemitones ?? 0))),
        start: n.startSeconds,
        hit: false,
        missed: false,
      }))
      .sort((a, b) => a.start - b.start);
    if (!keepRun) this.resetRun();
  }

  private rearm() {
    const now = syncEngine.state.currentSeconds;
    for (const t of this.targets) {
      if (t.start >= now - 0.02) {
        t.hit = false;
        t.missed = false;
      }
    }
  }

  private running() {
    if (syncEngine.countingDown) return false;
    const st = syncEngine.state.status;
    return st === "playing" || st === "waiting";
  }

  private onState(status: string, seconds: number) {
    if (status === "playing" && !this.wasRunning) {
      // Fresh start from the beginning: new run
      if (seconds < 0.05) this.resetRun();
      this.wasRunning = true;
    } else if (status === "waiting") {
      this.wasRunning = true;
    } else if (status === "paused") {
      this.wasRunning = false;
    } else if (status === "stopped") {
      const doc = useAppStore.getState().document;
      const ended = !!doc && this.lastSeconds >= doc.totalDuration - 0.6 && this.lastSeconds > 1;
      if (this.wasRunning && ended && this.state.played > 0 && !this.state.listen) {
        this.finish();
      }
      this.wasRunning = false;
      this.lastSeconds = 0;
    }
  }

  private onTick(seconds: number) {
    if (!this.running()) return;
    this.noteAssistance();
    this.lastSeconds = Math.max(this.lastSeconds, seconds);
    if (syncEngine.state.status === "waiting" || syncEngine.state.waitMode) return;
    let changed = false;
    for (const t of this.targets) {
      if (t.start > seconds - OK_S) break;
      if (!t.hit && !t.missed) {
        t.missed = true;
        this.state.missed++;
        const broke = this.state.streak > 0;
        this.breakStreak();
        this.judge("miss", null, 0, broke);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private onInput(midi: number, inputSeconds?: number) {
    if (!this.running() || !this.docId) return;
    this.noteAssistance();
    this.state.played++;
    const status = syncEngine.state.status;
    const now =
      inputSeconds ??
      (status === "playing" ? syncEngine.inputSeconds() : undefined) ??
      syncEngine.state.currentSeconds;
    const wait = syncEngine.state.waitMode;

    let best: Target | null = null;
    let bestDelta = Infinity;
    // A delayed input event may arrive after ticks have already marked its note missed.
    const delayed =
      inputSeconds !== undefined &&
      !wait &&
      status === "playing" &&
      (syncEngine.inputSeconds() ?? now) - now > 0.001;
    for (const t of this.targets) {
      const recoverable = delayed && t.missed && !t.hit && Math.abs(now - t.start) <= OK_S;
      if (t.hit || (t.missed && !recoverable) || t.midi !== midi) continue;
      const delta = now - t.start; // > 0: late
      if (wait) {
        // Waiting: the requested note is due now (or was hit a bit early)
        if (
          status === "waiting" ? delta >= -EARLY_WAIT_S && delta <= 0.2 : Math.abs(delta) <= OK_S
        ) {
          const d = Math.abs(delta);
          if (d < bestDelta) {
            bestDelta = d;
            best = t;
          }
        }
      } else if (Math.abs(delta) <= OK_S) {
        // Targets are sorted by start time: credit the oldest unplayed note still
        // in the window. Otherwise a late press on fast repeats takes the next
        // note and the following press counts as wrong.
        bestDelta = Math.abs(delta);
        best = t;
        break;
      }
    }

    if (!best) {
      // In wait mode, extra presses of a note already counted (same chord key held) are ignored
      this.state.wrong++;
      const broke = this.state.streak > 0;
      this.breakStreak();
      this.judge("miss", midi, 0, broke);
      syncEngine.audio.playMissThud();
      this.emit();
      return;
    }

    if (best.missed) {
      best.missed = false;
      this.state.missed--;
      this.state.grades.miss--;
    }
    best.hit = true;
    let kind: Judgement;
    if (wait) kind = bestDelta <= GOOD_S ? "perfect" : "good";
    else if (bestDelta <= PERFECT_S) kind = "perfect";
    else if (bestDelta <= GOOD_S) kind = "good";
    else kind = "ok";
    this.state.hits++;
    this.state.streak++;
    this.state.bestStreak = Math.max(this.state.bestStreak, this.state.streak);
    const before = this.state.multiplier;
    const m = multiplierFor(this.state.streak);
    if (m > this.state.multiplier) this.state.multBump++;
    this.state.multiplier = m;
    const points = HERO_POINTS[kind] * m;
    this.state.score += points;
    this.judge(kind, midi, points, false, m > before);
    this.emit();
  }

  private breakStreak() {
    this.state.streak = 0;
    this.state.multiplier = 1;
  }

  private judge(
    kind: Judgement,
    midi: number | null = null,
    points = 0,
    broke = false,
    levelUp = false
  ) {
    this.state.grades[kind]++;
    if (broke) this.state.breakId++;
    const judge = {
      kind,
      at: performance.now(),
      id: ++this.judgeId,
      midi,
      points,
      broke,
      levelUp,
    };
    this.state.lastJudge = judge;
    this.state.judges = [...this.state.judges.slice(-15), judge];
  }

  private finish() {
    // Targets that never came due and were not hit count as missed
    for (const t of this.targets) {
      if (!t.hit && !t.missed) {
        t.missed = true;
        this.state.missed++;
        this.state.grades.miss++;
      }
    }
    const total = this.targets.length;
    // Count the notes themselves, so replaying a passage can't count a note twice
    const hits = this.targets.filter((t) => t.hit).length;
    this.noteAssistance();
    const assisted = this.assistedRun || this.assistedNow();
    // Wrong keys count against accuracy: hits / (hits + missed + wrong)
    const accuracy = accuracyFor(hits, hits + this.state.missed, this.state.wrong);
    let previous = 0;
    try {
      previous = Number(localStorage.getItem(profileKey(BEST_PREFIX + this.songKey)) ?? 0) || 0;
    } catch {
      /* ignore */
    }
    const doc = useAppStore.getState().document;
    const song = builtinSongByTitle(doc?.title);
    let { stars, crown } = starsForRun(accuracy, assisted);
    let best = Math.max(previous, this.state.score);
    let newBest = previous > 0 && this.state.score > previous;
    let newTier: string | null = null;
    // A run with no note hit is not a completed song (no streak, no daily goal)
    if (song && hits > 0) {
      const done = recordCompletion(
        { songId: song.id, accuracy, score: this.state.score, previousScore: previous, assisted },
        BUILTIN_SONGS
      );
      ({ stars, crown, newBest, newTier } = done);
      best = done.record.score;
    }
    try {
      localStorage.setItem(
        profileKey(BEST_PREFIX + this.songKey),
        String(Math.max(previous, this.state.score))
      );
    } catch {
      /* ignore */
    }
    this.state.result = {
      score: this.state.score,
      bestStreak: this.state.bestStreak,
      hits,
      total,
      accuracy,
      stars,
      crown,
      best,
      newBest,
      songId: song?.id ?? null,
      newTier,
      assisted,
      grades: { ...this.state.grades },
    };
    this.emit();
  }
}

export const heroScore = new HeroScore();
