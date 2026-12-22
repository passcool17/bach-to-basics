/**
 * Background depth for the live sky (Piano Hero 37, step B3): 3 soft parallax
 * cloud / horizon silhouette layers, 2 depths of atmospheric particles and a
 * horizon glow above the keys that follows the combo. Pure helpers, so the
 * drawing code in SkyBackdrop stays small and the rules are unit-tested.
 */
import type { Mood, TimeBand } from "./skyWeather";

export interface SilhouetteLayer {
  /** Vertical centre of the ridge, as a fraction of the canvas height */
  y: number;
  /** Ridge height, as a fraction of the canvas height */
  amp: number;
  /** Horizontal drift in px per second (far layers move slower) */
  speed: number;
  /** Wavelengths of the ridge bumps, in px */
  wave: number;
  alpha: number;
}

/** Far → near. Kept in the lower part of the sky, under most of the falling notes' path. */
export const SILHOUETTE_LAYERS: SilhouetteLayer[] = [
  { y: 0.66, amp: 0.07, speed: 3, wave: 260, alpha: 0.16 },
  { y: 0.78, amp: 0.08, speed: 6.5, wave: 190, alpha: 0.2 },
  { y: 0.9, amp: 0.09, speed: 11, wave: 140, alpha: 0.24 },
];

/** Horizontal offset of a drifting layer at time t (seconds); 0 when motion is reduced. */
export function layerDrift(t: number, speed: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : t * speed;
}

/** Ridge colour (r,g,b) and a multiplier from the weather, by time of day. */
export function silhouetteTint(band: TimeBand, mood: Mood): { rgb: string; k: number } {
  const rgb =
    band === "night"
      ? "10,14,34"
      : band === "dawn"
        ? "120,80,120"
        : band === "dusk"
          ? "110,52,70"
          : "70,110,160";
  const k =
    mood === "fog"
      ? 0.55
      : mood === "storm"
        ? 1.25
        : mood === "rain" || mood === "drizzle"
          ? 1.1
          : 1;
  return { rgb, k };
}

type ParticleKind = "dust" | "stars" | "snow" | "rain";

/** Far particles: stars at night under a clear sky, snow / rain with that weather, else glowing dust. */
export function farParticleKind(band: TimeBand, mood: Mood): ParticleKind {
  if (mood === "snow") return "snow";
  if (mood === "rain" || mood === "drizzle" || mood === "storm") return "rain";
  if (band === "night") return "stars";
  return "dust";
}

/** Combo → horizon glow strength, 0 (no combo) to 1 (combo 30 or more). */
export function comboGlowStrength(streak: number): number {
  if (!(streak > 0)) return 0;
  return Math.min(1, streak / 30);
}

/** Gentle follow: moves `current` toward `target` by a time-based fraction (no jump on a miss). */
export function easeTo(
  current: number,
  target: number,
  dt: number,
  reducedMotion: boolean
): number {
  if (reducedMotion) return target;
  const a = 1 - Math.exp(-Math.max(0, dt) * 3);
  return current + (target - current) * a;
}
