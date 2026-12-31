export type CountdownPhase = "3" | "2" | "1" | "go";

export interface CountdownState {
  phase: CountdownPhase;
  beatMs: number;
  /** Distinguishes separate countdowns, including loop restarts */
  id: number;
}

/** 3, 2 and 1 each last 2 s, whatever the song tempo or playback speed. */
export const COUNTDOWN_BEAT_MS = 2000;

export const MIN_COUNTDOWN_BEAT_MS = 400;
export const MAX_COUNTDOWN_BEAT_MS = 1000;

/** Duration of the "Go!" overlay while the song is playing: one beat, kept between 400 and 1000 ms. */
export function countdownBeatMs(bpm: number, speed: number): number {
  const tempo = Number.isFinite(bpm) && bpm > 0 ? bpm : 120;
  const rate = Number.isFinite(speed) && speed > 0 ? speed : 1;
  const ms = 60000 / (tempo * rate);
  return Math.round(Math.min(MAX_COUNTDOWN_BEAT_MS, Math.max(MIN_COUNTDOWN_BEAT_MS, ms)));
}
