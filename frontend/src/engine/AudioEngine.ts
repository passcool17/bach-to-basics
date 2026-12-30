import type { NoteEvent } from "@bach-to-basics/shared";
import { withSampleFallback } from "../utils/sampleStorage";

/** smplr's note scheduler (type only: smplr itself is loaded lazily) */
type Scheduler = ReturnType<typeof import("smplr").Scheduler>;

// ── Instrument catalogue ──────────────────────────────────────────────────────

export type InstrumentId =
  | "grand" // Splendid Grand Piano (SplendidGrandPiano)
  | "bright" // Bright Acoustic Piano (Soundfont)
  | "electric" // CP80 Electric Grand (ElectricPiano)
  | "harpsichord" // Harpsichord (Soundfont)
  | "honkytonk"; // Honky-Tonk Piano (Soundfont)

export const INSTRUMENT_LABELS: Record<InstrumentId, string> = {
  grand: "Grand",
  bright: "Bright",
  electric: "E-Piano",
  harpsichord: "Harpsi",
  honkytonk: "Honky",
};

// Minimal common interface shared by all smplr players. Exported so the
// MP3 export pipeline can type the offline-rendering player the same way.
/**
 * Pascal's Yamaha PSS-A50 is tuned to A4 = 432 Hz. The sampled instruments are
 * recorded at A4 = 440 Hz, so every synthesized note is lowered by
 * 1200*log2(432/440) = -31.77 cents to match the keyboard.
 */
export const TUNING_CENTS_432 = 1200 * Math.log2(432 / 440);

/**
 * Pascal (Dec 22, 2026): the song's backing track should be quieter than the
 * notes the player plays. Song playback goes through its own piano at this gain;
 * notes played by the player (MIDI keyboard, on-screen keys) stay at 1.0.
 */
export const SONG_TRACK_GAIN = 0.57;

export type Player = {
  /** Resolves once the samples are loaded and the instrument can play */
  ready: Promise<void>;
  /** `time` (seconds, relative to ctx.currentTime) + `duration` enable
   *  offline batch rendering - if omitted, the note plays immediately. */
  start(opts: {
    note: number;
    velocity?: number;
    stopId?: number | string;
    time?: number;
    duration?: number;
    detune?: number;
  }): unknown;
  stop(opts?: { stopId?: number | string }): void;
};

/**
 * Load the lazy smplr chunk. A download cancelled by the browser (seen on some
 * first loads while the service worker starts) is retried instead of failing.
 */
async function importSmplr(): Promise<typeof import("smplr")> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await import("smplr");
    } catch (err) {
      if (attempt >= 3) throw err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
  }
}

/**
 * Wait until the page is loaded and the service worker has finished installing
 * (or failed / is absent), at most `maxMs`. Starting the 226 sample downloads
 * before that raced with the service worker start-up on some first loads, and
 * the browser cancelled them.
 */
export async function waitForStartupSettled(maxMs = 6000): Promise<void> {
  if (typeof window === "undefined") return;
  const start = Date.now();
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  if (document.readyState !== "complete") {
    await Promise.race([
      new Promise<void>((r) => window.addEventListener("load", () => r(), { once: true })),
      pause(maxMs),
    ]);
  }
  if (!("serviceWorker" in navigator)) return;
  // registerSW.js registers on the load event: give it a moment to appear
  await pause(300);
  while (Date.now() - start < maxMs) {
    let reg: ServiceWorkerRegistration | undefined;
    try {
      reg = await navigator.serviceWorker.getRegistration();
    } catch {
      return;
    }
    if (!reg) return;
    if (reg.active && !reg.installing) return;
    if (!reg.installing && !reg.waiting && !reg.active) return;
    await pause(150);
  }
}

/**
 * Build a smplr player for the given instrument against any AudioContext-like.
 *
 * smplr is imported DYNAMICALLY here (not at module top level) so it lands in
 * its own lazy chunk instead of the main bundle. The piano keyboard (PixiJS),
 * falling notes, and sheet music don't need smplr to render, so keeping it out
 * of the critical path lets the first paint happen much sooner. smplr only
 * loads on the first audio interaction (pre-warm on mount, or first note).
 *
 * Accepts `BaseAudioContext` (the common parent of both AudioContext and
 * OfflineAudioContext) so callers can pass an offline context for batch
 * rendering. The smplr instruments accept either.
 */
export async function createPlayer(
  id: InstrumentId,
  ctx: BaseAudioContext,
  options: { scheduler?: Scheduler; destination?: AudioNode } = {}
): Promise<Player> {
  const { SplendidGrandPiano, Soundfont, ElectricPiano, HttpStorage } = await importSmplr();
  // Missing or broken sample files fall back to a neighbouring sample
  const common = { storage: withSampleFallback(HttpStorage), ...options };
  switch (id) {
    case "grand":
      return SplendidGrandPiano(ctx, {
        ...common,
        // Samples served by the game itself (public-domain Splendid Grand Piano),
        // so the sound no longer depends on the third-party smpldsnds host.
        baseUrl: (import.meta.env.BASE_URL || "/") + "piano-samples",
      } as typeof common) as unknown as Player;
    case "bright":
      return Soundfont(ctx, {
        instrument: "bright_acoustic_piano",
        ...common,
      }) as unknown as Player;
    case "electric":
      return ElectricPiano(ctx, { instrument: "CP80", ...common }) as unknown as Player;
    case "harpsichord":
      return Soundfont(ctx, { instrument: "harpsichord", ...common }) as unknown as Player;
    case "honkytonk":
      return Soundfont(ctx, { instrument: "honkytonk_piano", ...common }) as unknown as Player;
  }
}

// Countdown clicks only play after a real user gesture.
let hasUserGesture = false;
if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
  const mark = (e: Event) => {
    if (!e.isTrusted) return;
    hasUserGesture = true;
  };
  for (const type of ["pointerdown", "pointerup", "touchend", "keydown"])
    window.addEventListener(type, mark, { capture: true, passive: true });
}

/** Peak amplitude of the countdown click, the soft cue before a song. */
export const COUNTDOWN_CLICK_PEAK = 0.039;

// ── AudioEngine ───────────────────────────────────────────────────────────────

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private player: Player | null = null;
  /** Second piano, routed through a quieter gain, for the song's own playback */
  private songPlayer: Player | null = null;
  private songGain: GainNode | null = null;
  private countdownOut: GainNode | null = null;
  /** Backing-track level chosen in Settings (0-1), kept across (re)loads */
  private songTrackGain = SONG_TRACK_GAIN;
  /** Set the backing-track level (0-1). Played notes keep their own piano at full level. */
  setSongTrackGain(v: number) {
    this.songTrackGain = Math.min(1, Math.max(0, Number.isFinite(v) ? v : SONG_TRACK_GAIN));
    if (this.songGain && this.ctx) {
      this.songGain.gain.setTargetAtTime(this.songTrackGain, this.ctx.currentTime, 0.02);
    }
  }

  private _currentId: InstrumentId = "grand";
  private _loaded = false;
  // Dedup: all callers await the same promise so we never create two AudioContexts
  private _loadPromise: Promise<void> | null = null;
  private _startupWaited = false;

  async load() {
    if (this._loaded) return;
    if (this._loadPromise) return this._loadPromise;
    this._loadPromise = (async () => {
      try {
        if (!this.ctx) this.ctx = new AudioContext();
        if (!this._startupWaited) {
          this._startupWaited = true;
          await waitForStartupSettled();
        }
        this.player = await createPlayer(this._currentId, this.ctx);
        await this.player.ready;
        try {
          this.songGain = this.ctx.createGain();
          this.songGain.gain.value = this.songTrackGain;
          this.songGain.connect(this.ctx.destination);
          this.songPlayer = await createPlayer(this._currentId, this.ctx, {
            destination: this.songGain,
          });
          await this.songPlayer.ready;
        } catch (err) {
          // Fall back to the main piano for the song rather than going silent
          console.warn("Song track piano unavailable, using the main piano:", err);
          this.songPlayer = null;
        }
        this._loaded = true;
      } catch (err) {
        // Reset the cached promise so the next call can retry. Without this,
        // a one-time failure (CDN hiccup, blocked sample fetch, etc.) would
        // leave _loaded=false and ALL audio permanently silent.
        this._loadPromise = null;
        this.player = null;
        console.error("AudioEngine.load failed:", err);
        throw err;
      }
    })();
    return this._loadPromise;
  }

  /**
   * Switch to a different instrument. If the AudioContext already exists the
   * new instrument is pre-loaded immediately so the next note plays without delay.
   */
  async setInstrument(id: InstrumentId): Promise<void> {
    if (id === this._currentId && this._loaded) return;
    this._currentId = id;
    this._loaded = false;
    this._loadPromise = null;
    // Silence any ongoing audio before swapping the player
    try {
      this.player?.stop?.();
    } catch {
      /* ignore */
    }
    this.player = null;
    try {
      this.songPlayer?.stop?.();
    } catch {
      /* ignore */
    }
    this.songPlayer = null;
    try {
      this.songGain?.disconnect();
    } catch {
      /* ignore */
    }
    this.songGain = null;
    // Pre-load the new instrument if an AudioContext already exists
    if (this.ctx) await this.load();
  }

  get loaded() {
    return this._loaded;
  }

  /**
   * Resume the AudioContext after a user gesture. Safe to call repeatedly.
   *
   * Browsers' autoplay policy keeps a freshly-created AudioContext in
   * "suspended" state until a real user gesture. Our `load()` is invoked on
   * mount (before any gesture) so the context exists but produces no sound
   * until this is called from a click/keydown handler.
   */
  /** Pause the audio context (saves battery while nothing plays); wake() resumes it. */
  async suspend() {
    if (this.ctx?.state === "running") {
      try {
        await this.ctx.suspend();
      } catch {
        /* ignore */
      }
    }
  }

  async wake() {
    if (!this.ctx) this.ctx = new AudioContext();
    if (!this.countdownOut || this.countdownOut.context !== this.ctx) {
      // Connect ahead of time so the first countdown click isn't lost
      this.countdownOut = this.ctx.createGain();
      this.countdownOut.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        /* ignore */
      }
    }
  }

  playNote(note: NoteEvent) {
    if (!this.player || !this._loaded) return;
    // Resume in case the AudioContext was created before a user gesture (browser
    // autoplay policy starts it suspended). Fire-and-forget, resolves quickly.
    this.ctx?.resume();
    // stopId = the note's own id (not its pitch) so releasing this note can't
    // cut off another, overlapping note of the same pitch (e.g. both hands on
    // one key, or legato repeats in audio transcriptions).
    (this.songPlayer ?? this.player).start({
      note: note.midi,
      velocity: note.velocity,
      stopId: note.id,
      detune: TUNING_CENTS_432,
    });
  }

  /** Release one scheduled note started by playNote(). */
  stopScheduledNote(note: NoteEvent) {
    if (!this.player || !this._loaded) return;
    (this.songPlayer ?? this.player).stop({ stopId: note.id });
  }

  /** Play a single MIDI note by number - for virtual keyboard clicks. */
  playMidi(midi: number, velocity = 90) {
    if (!this.player || !this._loaded) return;
    // Resume in case the AudioContext was created before a user gesture.
    this.ctx?.resume();
    this.player.start({ note: midi, velocity, stopId: midi, detune: TUNING_CENTS_432 });
  }

  /** Soft countdown click, about 18 dB below a played piano note. */
  playCountdownClick(go = false) {
    const ctx = this.ctx;
    const activated =
      hasUserGesture ||
      (typeof navigator !== "undefined" && !!navigator.userActivation?.hasBeenActive);
    if (!activated || !ctx || ctx.state !== "running") return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime((go ? 1174.66 : 880) * 2 ** (TUNING_CENTS_432 / 1200), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(COUNTDOWN_CLICK_PEAK, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(g);
      if (!this.countdownOut || this.countdownOut.context !== ctx) {
        this.countdownOut = ctx.createGain();
        this.countdownOut.connect(ctx.destination);
      }
      g.connect(this.countdownOut);
      osc.start(t);
      osc.stop(t + 0.11);
    } catch {
      /* ignore */
    }
  }

  /** Soft, dull low "miss" thud (Guitar Hero muted string), kept quiet. */
  playMissThud() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    try {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(120, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      f.type = "lowpass";
      f.frequency.value = 320;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(f);
      f.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    } catch {
      /* ignore */
    }
  }

  /**
   * Quiet score sounds (hit sparkle, multiplier level-up, combo break, tally tick).
   * Kept well below the piano notes and silent while the audio is muted/suspended.
   */
  playScoreSound(kind: "sparkle" | "levelup" | "break" | "tick" | "record") {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    try {
      const t = ctx.currentTime;
      const tone = (
        freq: number,
        at: number,
        dur: number,
        peak: number,
        type: OscillatorType = "sine"
      ) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t + at);
        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(peak, t + at + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t + at);
        osc.stop(t + at + dur + 0.02);
      };
      if (kind === "sparkle") {
        tone(2093, 0, 0.09, 0.025);
        tone(3136, 0.03, 0.08, 0.015);
      } else if (kind === "levelup") {
        tone(784, 0, 0.12, 0.035, "triangle");
        tone(988, 0.07, 0.12, 0.035, "triangle");
        tone(1319, 0.14, 0.2, 0.035, "triangle");
      } else if (kind === "break") {
        // soft falling sigh, gentler than the miss thud
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(392, t);
        osc.frequency.exponentialRampToValueAtTime(262, t + 0.22);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.03, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.28);
      } else if (kind === "tick") {
        tone(1568, 0, 0.035, 0.014);
      } else {
        tone(1047, 0, 0.16, 0.035, "triangle");
        tone(1319, 0.1, 0.16, 0.035, "triangle");
        tone(1568, 0.2, 0.3, 0.035, "triangle");
      }
    } catch {
      /* ignore */
    }
  }

  stopNote(midi: number) {
    if (!this.player || !this._loaded) return;
    this.player.stop({ stopId: midi });
  }

  stopAll() {
    try {
      this.player?.stop?.();
    } catch {
      /* ignore */
    }
    try {
      this.songPlayer?.stop?.();
    } catch {
      /* ignore */
    }
  }
}
