import * as PIXI from "pixi.js";
import { renderOnDemand } from "../../utils/renderOnDemand";
import { isBlackKey, midiToNoteName, midiToPitch } from "@bach-to-basics/shared";
import type { NoteEvent } from "@bach-to-basics/shared";
import type {
  NoteFilter,
  ColorTheme,
  CustomColors,
  NoteLabelMode,
  ImpactStyle,
} from "../../store/useAppStore";
import type { SustainRange } from "@bach-to-basics/shared";
import { lighten, hexToNum } from "../../utils/colorUtils";
import { useAppStore } from "../../store/useAppStore";
import { pitchColorNum, type PitchPalette } from "../../utils/pitchColors";

// ── Layout constants ──────────────────────────────────────────────────────────
// Yamaha PSS-A50: 37 keys, C2 to C5 by default (owner's manual, keyboard diagram p.12)
const MIDI_MIN = 36; // C2
const MIDI_MAX = 72; // C5
const FULL_MIN = 21;
const FULL_MAX = 108;
const POOL_SIZE = 1200;
// Clavier look (reference video dg1lmBe0S-M): black starry background, glowing rounded
// blocks, glow and sparks at impact, luminous line above the keys, crescent moon.
const CLAVIER_LOOK = true;
// Live sky (time of day + weather) drawn on a canvas behind: hide the black sky.
const liveSkyOn = () =>
  typeof document !== "undefined" && document.documentElement.dataset.liveSky === "1";

function isWhite(midi: number) {
  return !isBlackKey(midi);
}

// Index over the full 88 keys, shifted so that C2 (MIDI_MIN) is at x = 0.
// Notes outside C2-C5 keep their real position, just outside the visible area.
const whiteKeyIndex: number[] = new Array(FULL_MAX + 1).fill(0);
let wi = 0;
for (let m = FULL_MIN; m <= FULL_MAX; m++) {
  whiteKeyIndex[m] = wi;
  if (isWhite(m)) wi++;
}
const WHITE_OFFSET = whiteKeyIndex[MIDI_MIN];
for (let m = FULL_MIN; m <= FULL_MAX; m++) whiteKeyIndex[m] -= WHITE_OFFSET;
let TOTAL_WHITE_KEYS = 0;
for (let m = MIDI_MIN; m <= MIDI_MAX; m++) if (isWhite(m)) TOTAL_WHITE_KEYS++;

// ── Theme palette ─────────────────────────────────────────────────────────────
// Each theme has: left hand, right hand, unknown, and black-key variant (slightly lighter)
interface ThemePalette {
  left: number;
  right: number;
  unknown: number;
  leftBlack: number;
  rightBlack: number;
  unknownBlack: number;
}

const THEMES: Record<Exclude<ColorTheme, "custom">, ThemePalette> = {
  violet: {
    left: 0x7c3aed,
    right: 0x8b5cf6,
    unknown: 0x8b5cf6,
    leftBlack: 0xa78bfa,
    rightBlack: 0xc4b5fd,
    unknownBlack: 0xc4b5fd,
  },
  classic: {
    left: 0x2563eb,
    right: 0xdc2626,
    unknown: 0x7c3aed,
    leftBlack: 0x60a5fa,
    rightBlack: 0xf87171,
    unknownBlack: 0xa78bfa,
  },
  ocean: {
    left: 0x0284c7,
    right: 0x06b6d4,
    unknown: 0x0ea5e9,
    leftBlack: 0x38bdf8,
    rightBlack: 0x67e8f9,
    unknownBlack: 0x7dd3fc,
  },
  forest: {
    left: 0x15803d,
    right: 0x16a34a,
    unknown: 0x22c55e,
    leftBlack: 0x4ade80,
    rightBlack: 0x86efac,
    unknownBlack: 0xbbf7d0,
  },
  cascade: {
    left: 0x9333ea,
    right: 0x22d3ee,
    unknown: 0xa855f7,
    leftBlack: 0xb06af5,
    rightBlack: 0x4dd5ec,
    unknownBlack: 0xb87af8,
  },
};

/** Build a ThemePalette from three base hex colors (black-key variants auto-lightened). */
function paletteFromCustom(c: CustomColors): ThemePalette {
  const l = hexToNum(c.leftHand);
  const r = hexToNum(c.rightHand);
  const u = hexToNum(c.unknown);
  return {
    left: l,
    right: r,
    unknown: u,
    leftBlack: lighten(l, 1.55),
    rightBlack: lighten(r, 1.55),
    unknownBlack: lighten(u, 1.55),
  };
}

function noteColor(
  note: NoteEvent,
  showHandColors: boolean,
  theme: ColorTheme,
  customColors?: CustomColors
): number {
  const pal =
    theme === "custom" && customColors
      ? paletteFromCustom(customColors)
      : THEMES[theme as Exclude<ColorTheme, "custom">];
  const black = isBlackKey(note.midi);
  if (!showHandColors || note.hand === "unknown") {
    return black ? pal.unknownBlack : pal.unknown;
  }
  if (note.hand === "left") return black ? pal.leftBlack : pal.left;
  if (note.hand === "right") return black ? pal.rightBlack : pal.right;
  return black ? pal.unknownBlack : pal.unknown;
}

// ── Gradient helpers ──────────────────────────────────────────────────────────
/**
 * Linear-interpolate each RGB channel from c1 toward c2 by factor t (0=c1, 1=c2).
 * Unlike multiplicative lighten(), this NEVER blows light colours to pure white.
 */
function mixColor(c1: number, c2: number, t: number): number {
  const r1 = (c1 >> 16) & 0xff,
    r2 = (c2 >> 16) & 0xff;
  const g1 = (c1 >> 8) & 0xff,
    g2 = (c2 >> 8) & 0xff;
  const b1 = c1 & 0xff,
    b2 = c2 & 0xff;
  return (
    (Math.round(r1 + (r2 - r1) * t) << 16) |
    (Math.round(g1 + (g2 - g1) * t) << 8) |
    Math.round(b1 + (b2 - b1) * t)
  );
}

function makeGradient(base: number): PIXI.FillGradient {
  return new PIXI.FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    textureSpace: "local",
    colorStops: [
      { offset: 0, color: mixColor(base, 0xffffff, 0.55) }, // bright top - always colored, never pure white
      { offset: 0.22, color: mixColor(base, 0xffffff, 0.22) }, // slightly bright
      { offset: 0.62, color: base }, // solid base
      { offset: 1, color: mixColor(base, 0x000000, 0.3) }, // deeper bottom
    ],
  });
}

// ── ImpactFlash ───────────────────────────────────────────────────────────────
// Soft bloom effect: two expanding filled halos + a brief central sparkle.
// No hard strokes, no particles - purely diffuse light that dissolves gently.
class ImpactFlash {
  container: PIXI.Container;
  private outerBloom: PIXI.Graphics; // large, very soft, low-opacity halo
  private innerBloom: PIXI.Graphics; // smaller, slightly more visible glow
  private sparkle: PIXI.Graphics; // tiny bright flash at moment of contact
  active = false;
  private t = 0;
  private noteW = 0;
  private baseColor = 0xffffff;

  constructor() {
    this.container = new PIXI.Container();
    this.outerBloom = new PIXI.Graphics();
    this.innerBloom = new PIXI.Graphics();
    this.sparkle = new PIXI.Graphics();
    // Render back-to-front: outer halo, inner glow, sparkle on top
    this.container.addChild(this.outerBloom, this.innerBloom, this.sparkle);
    this.container.visible = false;
  }

  trigger(cx: number, cy: number, w: number, color: number) {
    this.noteW = w;
    this.baseColor = color;
    this.t = 0;
    this.active = true;
    this.container.visible = true;
    this.container.x = cx;
    this.container.y = cy;
    this._draw();
  }

  /** dtFrames: PIXI ticker.deltaTime (1.0 = one 60fps frame). Frame-rate independent. */
  advance(dtFrames: number): boolean {
    this.t += dtFrames * 0.033; // ~500ms total at 60fps
    if (this.t >= 1) {
      this.reset();
      return true;
    }
    this._draw();
    return false;
  }

  private _draw() {
    const { t, noteW, baseColor } = this;
    // Cubic ease-out: rapid initial expansion that smoothly decelerates
    const et = 1 - (1 - t) * (1 - t) * (1 - t);

    // ── Inner bloom - note-colored soft glow ─────────────────────────────────
    const r1 = noteW * 0.4 + et * noteW * 1.5;
    this.innerBloom.clear();
    this.innerBloom.circle(0, 0, r1);
    this.innerBloom.fill({
      color: CLAVIER_LOOK ? mixColor(baseColor, 0xffffff, 0.4) : baseColor,
      alpha: (1 - t) * (CLAVIER_LOOK ? 0.55 : 0.28),
    });

    // ── Outer bloom - large diffuse halo, 80ms delayed start ─────────────────
    const t2 = Math.max(0, t - 0.1);
    const et2 = 1 - (1 - t2) * (1 - t2) * (1 - t2);
    const r2 = noteW * 0.4 + et2 * noteW * 3.0;
    this.outerBloom.clear();
    this.outerBloom.circle(0, 0, r2);
    this.outerBloom.fill({ color: baseColor, alpha: (1 - t2) * 0.1 });

    // ── Sparkle - bright note-colored flash that exists only for the first ~100ms ──
    // Using baseColor (the note's own color) instead of white so it's visible in
    // both dark and light mode (white would be invisible on the light #EEF1FA bg).
    const sa = Math.max(0, 1 - t * 5.0);
    this.sparkle.clear();
    if (sa > 0) {
      const sr = noteW * 0.35 * (1 - et);
      if (sr > 0.5) {
        this.sparkle.circle(0, 0, sr);
        this.sparkle.fill({ color: baseColor, alpha: sa * 0.8 });
      }
    }
  }

  reset() {
    this.active = false;
    this.container.visible = false;
    this.outerBloom.clear();
    this.innerBloom.clear();
    this.sparkle.clear();
  }
}

// ── NoteBar ───────────────────────────────────────────────────────────────────
let labelResolution = 1;
const labelWidthCache = new Map<string, number>();

class NoteBar {
  container: PIXI.Container;
  private bg: PIXI.Graphics;
  private glow: PIXI.Graphics; // Clavier look: soft halo around the block
  private flash: PIXI.Graphics; // Clavier look: bright leading edge at the strike line
  /** Seconds since this bar reached the strike line (-1: not yet) */
  hitAge = -1;
  private label: PIXI.Text;
  /** Whether this bar's label should be shown at all (text non-empty AND bar big enough). */
  private labelWanted = false;
  /** Cached at configure() time so relabel() can recompute labelWanted without re-rendering the bar. */
  private barWidth = 0;
  private barHeight = 0;
  note: NoteEvent | null = null;
  active = false;
  impactFired = false;
  baseColor = 0;

  constructor() {
    this.container = new PIXI.Container();
    this.bg = new PIXI.Graphics();
    this.glow = new PIXI.Graphics();
    this.flash = new PIXI.Graphics();
    this.flash.blendMode = "add";
    this.flash.visible = false;
    this.label = new PIXI.Text({
      text: "",
      style: {
        fontSize: 11,
        fill: 0x0b0f14,
        fontFamily: "Space Grotesk, system-ui, sans-serif",
        fontWeight: "800",
        // A thin, solid outline keeps contrast on dark notes without a blurred halo.
        stroke: { color: 0xffffff, width: 1.5, join: "round" },
      },
    });
    this.label.anchor.set(0.5, 0.5);
    this.label.roundPixels = true;
    this.container.addChild(this.glow, this.bg, this.flash, this.label);
    this.container.visible = false;
  }

  configure(
    note: NoteEvent,
    x: number,
    barWidth: number,
    startY: number,
    barHeight: number,
    gradient: PIXI.FillGradient,
    baseColor: number,
    labelText: string,
    cornerRadius: number,
    showOutline: boolean
  ) {
    this.note = note;
    this.active = true;
    this.impactFired = false;
    this.hitAge = -1;
    this.flash.visible = false;
    this.baseColor = baseColor;
    this.barWidth = barWidth;
    this.barHeight = barHeight;
    this.container.visible = true;
    this.container.x = x;
    this.container.y = startY;

    const r = Math.min(cornerRadius, barWidth * 0.25);
    this.bg.clear();
    this.glow.clear();
    if (CLAVIER_LOOK) {
      // Soft halo: a few expanding rounded rectangles with low alpha.
      const layers: Array<[number, number]> = [
        [20, 0.035],
        [14, 0.06],
        [9, 0.1],
        [5, 0.18],
        [2, 0.32],
      ];
      this.glow.blendMode = "add";
      for (const [pad, alpha] of layers) {
        this.glow.roundRect(-pad, -pad, barWidth + pad * 2, barHeight + pad * 2, r + pad);
        this.glow.fill({ color: baseColor, alpha });
      }
    }

    if (CLAVIER_LOOK) {
      // Neon glass: translucent gradient core (lighter, glassy top, deeper foot),
      // crisp bright rim, and a thin inner sheen near the top.
      const rad = Math.min(r, barWidth * 0.25);
      if (liveSkyOn()) {
        // Dark outline + soft drop shadow: keeps blue/yellow bars crisp on a bright day sky
        this.bg.roundRect(-3, -1.5, barWidth + 6, barHeight + 6, rad + 3);
        this.bg.fill({ color: 0x000000, alpha: 0.22 });
        this.bg.roundRect(-1.8, -1.8, barWidth + 3.6, barHeight + 3.6, rad + 1.8);
        this.bg.fill({ color: 0x05080f, alpha: 0.85 });
      }
      this.bg.roundRect(0, 0, barWidth, barHeight, rad);
      this.bg.fill(gradient);
      this.bg.alpha = 1;
      if (barWidth > 8 && barHeight > 10) {
        this.bg.roundRect(2.5, 2, barWidth - 5, Math.min(barHeight * 0.22, 6), rad * 0.6);
        this.bg.fill({ color: 0xffffff, alpha: 0.28 });
        const cw = Math.max(2, barWidth * 0.22);
        this.bg.roundRect((barWidth - cw) / 2, barHeight * 0.2, cw, barHeight * 0.62, cw / 2);
        this.bg.fill({ color: mixColor(baseColor, 0xffffff, 0.55), alpha: 0.35 });
      }
      this.bg.roundRect(0, 0, barWidth, barHeight, rad);
      this.bg.stroke({ width: 1.6, color: mixColor(baseColor, 0xffffff, 0.8), alpha: 0.95 });
      // leading-edge flash shape (shown when the bar touches the strike line)
      this.flash.clear();
      const fh = Math.min(7, Math.max(3, barHeight * 0.3));
      this.flash.roundRect(-1, barHeight - fh, barWidth + 2, fh + 1, rad * 0.6);
      this.flash.fill({ color: mixColor(baseColor, 0xffffff, 0.85), alpha: 1 });
      this.flash.roundRect(-4, barHeight - fh - 3, barWidth + 8, fh + 6, rad);
      this.flash.fill({ color: baseColor, alpha: 0.35 });
    } else {
      // Gradient fill (mixColor-based stops, always colored, never pure white)
      this.bg.roundRect(0, 0, barWidth, barHeight, r);
      this.bg.fill(gradient);
    }

    // Subtle white highlight strip at the very top
    if (barHeight > 10 && !CLAVIER_LOOK) {
      const hlH = Math.min(barHeight * 0.18, 7);
      this.bg.roundRect(1, 1, barWidth - 2, hlH, r * 0.6);
      this.bg.fill({ color: 0xffffff, alpha: 0.2 });
    }

    // Border - subtle white tint by default; colored outline when enabled
    if (!CLAVIER_LOOK) {
      this.bg.roundRect(0, 0, barWidth, barHeight, r);
      if (showOutline) {
        this.bg.stroke({ width: 1.5, color: baseColor, alpha: 0.55 });
      } else {
        this.bg.stroke({ width: 1, color: 0xffffff, alpha: 0.15 });
      }
    }

    // Label - position updated each tick for tall notes via updateLabelY()
    // Scale font to fit the bar: tiny bars (≤ 8 px tall or black-key narrow)
    // use size 6-7 so the text doesn't dwarf the note; normal bars use 10.
    this.setLabel(labelText);
    this.label.x = barWidth / 2;
    this.label.y = barHeight / 2;
    this.snapLabel();
    // Show labels whenever the bar is tall enough to hold the text (≥ 6 px)
    // and wide enough to be legible (≥ 7 px).  The 6 px threshold means even
    // the minimum-height (minNoteHeight=8) bars get a label; at tiny sizes the
    // font is already scaled down to 6-7 px so overflow is imperceptible.
    this.labelWanted = labelText.length > 0 && barHeight > 6 && barWidth > 7;
    this.label.visible = this.labelWanted;
  }

  /** Update just the label text on an already-configured bar. Cheap: no re-rendering of bg. */
  relabel(labelText: string) {
    this.setLabel(labelText);
    this.label.x = this.barWidth / 2;
    this.label.y = this.barHeight / 2;
    this.snapLabel();
    this.labelWanted = labelText.length > 0 && this.barHeight > 6 && this.barWidth > 7;
    this.label.visible = this.labelWanted;
  }

  private setLabel(labelText: string) {
    const w = this.barWidth;
    const h = this.barHeight;
    let size = h <= 8 ? 7 : w <= 11 ? 8 : 12;
    if (size === 12 && labelText) {
      // Larger letters are easier to read on a phone; reduce only to fit the bar.
      size = h >= 16 ? 16 : h >= 12 ? 15 : 13;
      const key = labelText + "|" + size;
      let width = labelWidthCache.get(key);
      if (width === undefined) {
        this.label.style.fontSize = size;
        width = PIXI.CanvasTextMetrics.measureText(labelText, this.label.style).width;
        if (labelWidthCache.size > 500) labelWidthCache.clear();
        labelWidthCache.set(key, width);
      }
      const available = Math.max(1, w - 2);
      if (width > available) size = Math.max(12, Math.floor((size * available) / width));
    }
    if (this.label.style.fontSize !== size) this.label.style.fontSize = size;
    this.label.text = labelText;
  }

  private snapLabel() {
    const r = labelResolution;
    this.label.x = Math.round((this.container.x + this.label.x) * r) / r - this.container.x;
    this.label.y = Math.round((this.container.y + this.label.y) * r) / r - this.container.y;
  }

  /** Keep label clamped within the visible portion of the bar (for very tall notes). */
  updateLabelY(containerY: number, barHeight: number, viewportHeight: number) {
    if (!this.labelWanted) {
      this.label.visible = false;
      return;
    }
    // Visible slice of the bar in local coords
    const localTop = Math.max(0, -containerY);
    const localBottom = Math.min(barHeight, viewportHeight - containerY);
    if (localBottom <= localTop) {
      this.label.visible = false;
      return;
    }
    this.label.visible = true;
    const midLocal = (localTop + localBottom) / 2;
    // Only reposition if the natural center is outside the visible slice
    const natural = barHeight / 2;
    this.label.x = this.barWidth / 2;
    this.label.y = natural >= localTop && natural <= localBottom ? natural : midLocal;
    this.snapLabel();
  }

  /** Leading-edge flash while the bar crosses the strike line (age in seconds). */
  setHitFlash(age: number) {
    if (age < 0 || age > 0.45) {
      this.flash.visible = false;
      return;
    }
    this.flash.visible = true;
    this.flash.alpha = Math.max(0, 1 - age / 0.45);
  }

  reset() {
    this.note = null;
    this.active = false;
    this.impactFired = false;
    this.hitAge = -1;
    this.flash.visible = false;
    this.baseColor = 0;
    this.labelWanted = false;
    this.label.visible = false;
    this.container.visible = false;
  }
}

type ParticleKind = "spark" | "ember" | "bokeh";
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  decay: number;
  gravity: number;
  color: number;
  kind: ParticleKind;
  phase: number;
  curl: number;
  sprite?: PIXI.Sprite;
}

/** Soft radial glow sprite texture, drawn once offscreen (no per-frame shadowBlur). */
function makeGlowTexture(kind: ParticleKind): PIXI.Texture {
  const size = kind === "bokeh" ? 64 : 32;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const R = size / 2;
  const g = ctx.createRadialGradient(R, R, 0, R, R, R);
  if (kind === "spark") {
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.85)");
    g.addColorStop(0.55, "rgba(255,255,255,0.25)");
    g.addColorStop(1, "rgba(255,255,255,0)");
  } else if (kind === "ember") {
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.35, "rgba(255,255,255,0.45)");
    g.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    g.addColorStop(0, "rgba(255,255,255,0.38)");
    g.addColorStop(0.6, "rgba(255,255,255,0.22)");
    g.addColorStop(0.85, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(255,255,255,0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return PIXI.Texture.from(c);
}

// ── Options & renderer ────────────────────────────────────────────────────────
export interface FallingNotesOptions {
  width: number;
  height: number;
  viewportSeconds: number;
  fallingNotesLabelMode?: NoteLabelMode;
  /** When true, append the assigned finger digit to each note bar's label */
  showFingering: boolean;
  showHandColors: boolean;
  useFlats: boolean;
  noteFilter: NoteFilter;
  colorTheme: ColorTheme;
  customColors?: CustomColors;
  /** Colour bars by pitch with this palette instead of by hand (null: off) */
  pitchPalette?: PitchPalette | null;
  showGrid?: boolean;
  showMeasureNums?: boolean;
  measureStarts?: number[];
  /** Which visual effect plays when a note reaches the hit line */
  impactStyle?: ImpactStyle;
  /** Minimum pixel height for note bars - prevents staccato slivers */
  minNoteHeight?: number; // default 8
  /** Border radius for note bars (0 = sharp, 12 = pill) */
  noteCornerRadius?: number; // default 4
  /** Draw horizontal beat/measure lines across the canvas */
  showBeatLines?: boolean;
  /** Pre-computed beat start times in seconds */
  beatStarts?: number[];
  /** Draw sustain pedal (CC64) regions as semi-transparent bands */
  showSustainPedal?: boolean;
  /** Sustain pedal on/off ranges in seconds */
  sustainRanges?: SustainRange[];
  /** Draw a colored outline stroke around note bars */
  showNoteOutline?: boolean;
  /** Show ghost indicators for notes that have ended while sustain pedal is held */
  showSustainedNotes?: boolean;
  /** True when the app is in dark mode - used to choose hit-line and beat-line colors */
  darkMode?: boolean;
}

/** Large note areas are limited; phone-sized areas keep their native sharpness. */
export function notesResolution(width: number, height: number, dpr: number, quality = 1): number {
  const area = width * height;
  if (area < 350_000) return dpr;
  const base = Math.min(dpr, 2, Math.sqrt(1_500_000 / area));
  return Math.max(Math.min(base, 0.75), base * quality);
}

export class FallingNotesRenderer {
  app: PIXI.Application;
  private _initialized = false;
  private noteQuality = 1;
  private frameLast = 0;
  private frameElapsed = 0;
  private frameCount = 0;

  private adaptResolution() {
    const now = performance.now();
    const dt = this.frameLast ? now - this.frameLast : 0;
    this.frameLast = now;
    const { width, height } = this.opts;
    if (
      width * height < 350_000 ||
      document.hidden ||
      useAppStore.getState().status !== "playing" ||
      dt <= 0 ||
      dt > 2000
    ) {
      this.frameElapsed = 0;
      this.frameCount = 0;
      return;
    }
    this.frameElapsed += dt;
    this.frameCount++;
    if (this.frameElapsed < 2500) return;
    const average = this.frameElapsed / this.frameCount;
    this.frameElapsed = 0;
    this.frameCount = 0;
    if (average <= 50) return;
    const dpr = window.devicePixelRatio || 1;
    const current = notesResolution(width, height, dpr, this.noteQuality);
    const nextQuality = this.noteQuality * 0.75;
    const next = notesResolution(width, height, dpr, nextQuality);
    if (next < current) {
      this.noteQuality = nextQuality;
      labelResolution = next;
      this.app.renderer.resize(width, height, next);
      this.frameLast = 0;
    }
  }
  private opts: FallingNotesOptions;
  private pool: NoteBar[] = [];
  private active = new Map<string, NoteBar>();
  private hitLine: PIXI.Graphics;
  private ghostBar: PIXI.Graphics;

  private whiteW = 0;
  private blackW = 0;

  // Gradient cache: base color to FillGradient (safe to share; textureSpace:"local" adapts per shape)
  private gradientCache = new Map<number, PIXI.FillGradient>();

  private flashes: ImpactFlash[] = [];
  private flashLayer!: PIXI.Container;
  private measureLayer!: PIXI.Container;
  private particleLayer!: PIXI.Container;
  private particles: Particle[] = [];
  private spritePool: PIXI.Sprite[] = [];
  private glowTex: Record<ParticleKind, PIXI.Texture> | null = null;
  /** Strike-line blooms above keys being hit */
  private blooms: Array<{
    x: number;
    w: number;
    color: number;
    age: number;
    glow: PIXI.Sprite;
    core: PIXI.Sprite;
  }> = [];
  private bloomLayer!: PIXI.Container;
  private starLayer!: PIXI.Container;
  private stars: Array<{ s: PIXI.Sprite; base: number; speed: number; phase: number }> = [];
  private skyTime = 0;
  private reduceMotion =
    typeof window !== "undefined" &&
    !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  private gridLayer!: PIXI.Graphics;
  private skyLayer!: PIXI.Graphics;
  private beatLayer!: PIXI.Graphics;
  private sustainLineLayer!: PIXI.Graphics; // thin connecting line
  private sustainTextLayer!: PIXI.Container; // "Ped" / "✱" text pool
  /** Ghost indicators for notes that ended while sustain was held */
  private sustainedNoteLayer!: PIXI.Graphics;
  private sustainedNotes = new Map<
    string,
    { midi: number; baseColor: number; endSeconds: number }
  >();

  constructor(opts: FallingNotesOptions) {
    this.opts = opts;
    this.app = new PIXI.Application();
    this.hitLine = new PIXI.Graphics();
    this.ghostBar = new PIXI.Graphics();
    this.ghostBar.visible = false;
  }

  /** Keeps the canvas redrawing for a moment; it sleeps when nothing changes. */
  private wake: (forMs?: number) => void = () => {};

  async init(canvas: HTMLCanvasElement) {
    await this.app.init({
      canvas,
      width: this.opts.width,
      height: this.opts.height,
      // Fully transparent: the pane's CSS background shows through. The clear
      // colour must stay black. WebGL treats it as premultiplied, so any other
      // colour at alpha 0 gets ADDED to the page behind (a 0x050509 here made
      // the falling-notes area visibly lighter than the sheet, more so on iPad).
      backgroundColor: 0x000000,
      backgroundAlpha: CLAVIER_LOOK && !liveSkyOn() ? 1 : 0,
      antialias: true,
      resolution: notesResolution(this.opts.width, this.opts.height, window.devicePixelRatio || 1),
      autoDensity: true,
      // Keep framebuffer alive for screenshot tools (Playwright) in dev mode
      ...(import.meta.env.DEV ? { preserveDrawingBuffer: true } : {}),
    });

    this.computeLayout();

    const noteLayer = new PIXI.Container();
    for (let i = 0; i < POOL_SIZE; i++) {
      const bar = new NoteBar();
      this.pool.push(bar);
      noteLayer.addChild(bar.container);
    }

    this.drawHitLine();
    this.gridLayer = this.buildGrid();
    this.gridLayer.visible = this.opts.showGrid ?? false;

    this.sustainLineLayer = new PIXI.Graphics();
    this.sustainTextLayer = new PIXI.Container();
    // Pool of 80 text objects (up to 40 Ped + 40 ✱ markers visible at once)
    for (let i = 0; i < 80; i++) {
      const t = new PIXI.Text({
        text: "",
        style: {
          fontSize: 11,
          fill: 0xa855f7,
          fontFamily: "Space Grotesk, system-ui, sans-serif",
          fontStyle: "italic",
          fontWeight: "700",
        },
      });
      t.x = 10;
      t.visible = false;
      this.sustainTextLayer.addChild(t);
    }

    this.beatLayer = new PIXI.Graphics();
    this.sustainedNoteLayer = new PIXI.Graphics();

    this.particleLayer = new PIXI.Container();
    this.particleLayer.blendMode = "add";
    this.bloomLayer = new PIXI.Container();
    this.bloomLayer.blendMode = "add";
    this.starLayer = new PIXI.Container();

    this.skyLayer = new PIXI.Graphics();
    if (CLAVIER_LOOK) {
      window.addEventListener("piano-hero-live-sky", this.onLiveSky);
      window.addEventListener("piano-hero-sky-look", this.onSkyLook);
      this.onLiveSky();
      this.glowTex = {
        spark: makeGlowTexture("spark"),
        ember: makeGlowTexture("ember"),
        bokeh: makeGlowTexture("bokeh"),
      };
      this.drawSky();
    }

    this.flashLayer = new PIXI.Container();
    for (let i = 0; i < 30; i++) {
      const f = new ImpactFlash();
      this.flashes.push(f);
      this.flashLayer.addChild(f.container);
    }

    this.measureLayer = new PIXI.Container();
    for (let i = 0; i < 60; i++) {
      const t = new PIXI.Text({
        text: "",
        style: {
          fontSize: 11,
          fill: 0x8896b8,
          fontFamily: "Space Grotesk, system-ui, sans-serif",
          fontWeight: "600",
        },
      });
      t.x = 10; // the header's gutter
      t.visible = false;
      this.measureLayer.addChild(t);
    }

    this.app.stage.addChild(
      this.skyLayer,
      this.starLayer,
      this.gridLayer,
      this.sustainLineLayer,
      this.sustainTextLayer,
      this.beatLayer,
      noteLayer,
      this.particleLayer,
      this.sustainedNoteLayer,
      this.measureLayer,
      this.flashLayer,
      this.bloomLayer,
      this.hitLine,
      this.ghostBar
    );
    this._initialized = true;
    labelResolution = this.app.renderer.resolution;
    this.onLiveSky();
    // Redraw only while something changes (see renderOnDemand)
    this.wake = renderOnDemand(this.app);
    this.app.ticker.add(() => this.adaptResolution());
    this.wake();
  }

  private computeLayout() {
    this.whiteW = this.opts.width / TOTAL_WHITE_KEYS;
    this.blackW = this.whiteW * 0.6;
  }

  private drawHitLine() {
    this.hitLine.clear();
    if (!CLAVIER_LOOK) {
      // Hit line intentionally left invisible - the CSS border between the notes
      // canvas and the piano keyboard already provides a clean visual separator.
      return;
    }
    // Luminous energy seam just above the keys: wide soft halo, warm glow, white-hot core.
    const y = this.opts.height - 3;
    const w = this.opts.width;
    // Live sky: tint the seam with the sky accent (icy blue below 0 °C, gold when warm...)
    let tint: number | null = null;
    if (liveSkyOn() && typeof document !== "undefined") {
      const hex = getComputedStyle(document.documentElement)
        .getPropertyValue("--sky-accent")
        .trim();
      if (/^#[0-9a-f]{6}$/i.test(hex)) tint = parseInt(hex.slice(1), 16);
    }
    const tc = (c: number) => (tint === null ? c : mixColor(c, tint, 0.7));
    for (const [h, a, c] of (
      [
        [44, 0.035, 0xff9a3c],
        [30, 0.06, 0xffa848],
        [18, 0.11, 0xffb860],
        [10, 0.2, 0xffc878],
        [5, 0.42, 0xffdc9a],
        [2.6, 0.8, 0xfff0d0],
      ] as Array<[number, number, number]>
    ).map(([h, a, c]) => [h, a, tc(c)] as [number, number, number])) {
      this.hitLine.rect(0, y - h / 2, w, h);
      this.hitLine.fill({ color: c, alpha: a });
    }
    this.hitLine.rect(0, y - 0.6, w, 1.2);
    this.hitLine.fill({ color: 0xfffbef, alpha: 1 });
  }

  /** Black sky with faint stars and an atmospheric crescent moon in the upper right. */
  private drawSky() {
    const g = this.skyLayer;
    const { width, height } = this.opts;
    g.clear();
    g.rect(0, 0, width, height);
    g.fill({ color: 0x000000 });
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    // Static faint stars (drawn in the sky), plus a few twinkling ones as sprites
    for (let i = 0; i < 60; i++) {
      const x = rnd() * width;
      const y = rnd() * height * 0.9;
      g.circle(x, y, 0.5 + rnd() * 0.8);
      g.fill({ color: 0xfff4dc, alpha: 0.1 + rnd() * 0.25 });
    }
    if (this.glowTex) {
      for (const st of this.stars) st.s.destroy();
      this.stars = [];
      this.starLayer.removeChildren();
      for (let i = 0; i < 22; i++) {
        const sp = new PIXI.Sprite(this.glowTex.spark);
        sp.anchor.set(0.5);
        sp.x = rnd() * width;
        sp.y = rnd() * height * 0.85;
        const d = 2.2 + rnd() * 3.2;
        sp.width = d;
        sp.height = d;
        sp.tint = rnd() < 0.3 ? 0xcfe8ff : 0xfff4dc;
        const base = 0.35 + rnd() * 0.5;
        sp.alpha = base;
        this.starLayer.addChild(sp);
        this.stars.push({ s: sp, base, speed: 0.6 + rnd() * 1.4, phase: rnd() * 6.28 });
      }
    }
    // Crescent moon: textured disc (craters, limb shading) masked to a crescent, plus soft halo.
    const R = Math.max(26, Math.min(60, width * 0.045));
    const cx = width - R * 1.6;
    const cy = R * 1.7 + 64; // below the song buttons in the upper right
    const size = Math.ceil(R * 5);
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d")!;
    const mx = size / 2;
    const my = size / 2;
    // halo
    const halo = ctx.createRadialGradient(mx, my, R * 0.6, mx, my, R * 2.4);
    halo.addColorStop(0, "rgba(216,190,140,0.20)");
    halo.addColorStop(0.45, "rgba(200,170,120,0.07)");
    halo.addColorStop(1, "rgba(200,170,120,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, size, size);
    // moon disc with shading
    const disc = ctx.createRadialGradient(mx + R * 0.35, my, R * 0.1, mx, my, R);
    disc.addColorStop(0, "rgba(226,206,160,0.62)");
    disc.addColorStop(0.7, "rgba(190,162,112,0.5)");
    disc.addColorStop(1, "rgba(150,124,84,0.38)");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.fill();
    // craters
    let ms = 777;
    const mr = () => {
      ms = (ms * 1103515245 + 12345) & 0x7fffffff;
      return ms / 0x7fffffff;
    };
    for (let i = 0; i < 14; i++) {
      const a = mr() * Math.PI * 2;
      const d = Math.sqrt(mr()) * R * 0.85;
      const cr = R * (0.06 + mr() * 0.13);
      const x = mx + Math.cos(a) * d;
      const y = my + Math.sin(a) * d;
      ctx.beginPath();
      ctx.arc(x, y, cr, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(90,70,45," + (0.1 + mr() * 0.12).toFixed(3) + ")";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + cr * 0.25, y + cr * 0.25, cr * 0.7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,240,210,0.06)";
      ctx.fill();
    }
    // carve the crescent: erase with an offset disc
    ctx.globalCompositeOperation = "destination-out";
    const cut = ctx.createRadialGradient(
      mx - R * 0.42,
      my - R * 0.12,
      R * 0.7,
      mx - R * 0.42,
      my - R * 0.12,
      R * 0.95
    );
    cut.addColorStop(0, "rgba(0,0,0,1)");
    cut.addColorStop(1, "rgba(0,0,0,0.92)");
    ctx.fillStyle = cut;
    ctx.beginPath();
    ctx.arc(mx - R * 0.42, my - R * 0.12, R * 0.92, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    const tex = PIXI.Texture.from(c);
    if (this.moonSprite) this.moonSprite.destroy();
    const moon = new PIXI.Sprite(tex);
    moon.anchor.set(0.5);
    moon.x = cx;
    moon.y = cy;
    this.moonSprite = moon;
    // child of the sky: stays behind the stars sprites, grid and notes
    this.starLayer.addChildAt(moon, 0);
  }

  private moonSprite: PIXI.Sprite | null = null;

  /** Live sky on: transparent canvas and no black starry sky / moon of its own. */
  private onSkyLook = () => {
    if (!this.hitLine) return;
    this.drawHitLine();
    this.wake();
  };

  private onLiveSky = () => {
    if (!this.skyLayer) return;
    const on = liveSkyOn();
    this.app.renderer.background.alpha = CLAVIER_LOOK && !on ? 1 : 0;
    if (this.skyLayer) this.skyLayer.visible = !on;
    if (this.starLayer) this.starLayer.visible = !on;
    this.wake();
  };

  private buildGrid(): PIXI.Graphics {
    const g = new PIXI.Graphics();

    // Faint vertical separator at every C (octave markers)
    // Neutral gray at low opacity - visible on both dark and light backgrounds
    for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
      if (midi % 12 === 0 && isWhite(midi)) {
        const x = whiteKeyIndex[midi] * this.whiteW;
        g.rect(x, 0, 1, this.opts.height);
        g.fill({ color: 0x808090, alpha: 0.2 });
      }
    }
    return g;
  }

  private noteX(midi: number): number {
    if (isWhite(midi)) return whiteKeyIndex[midi] * this.whiteW;
    return whiteKeyIndex[midi - 1] * this.whiteW + this.whiteW - this.blackW / 2;
  }

  private getGradient(base: number): PIXI.FillGradient {
    let g = this.gradientCache.get(base);
    if (!g) {
      g = makeGradient(base);
      this.gradientCache.set(base, g);
    }
    return g;
  }

  private noteLabel(note: NoteEvent): string {
    const parts: string[] = [];
    const labelText = this.pitchLabelFor(note.midi);
    if (labelText) parts.push(labelText);
    if (this.opts.showFingering && note.finger) parts.push(String(note.finger));
    return parts.join(" ");
  }

  private pitchLabelFor(midi: number): string {
    const mode = this.opts.fallingNotesLabelMode ?? "none";
    if (mode === "none") return "";
    const white = isWhite(midi);
    if (mode === "c_only") {
      return midi % 12 === 0 ? midiToPitch(midi, this.opts.useFlats) : "";
    }
    if (mode === "white" && !white) return "";
    if (mode === "black" && white) return "";
    // "white", "black", "all": note name class only (no octave)
    return midiToNoteName(midi, this.opts.useFlats);
  }

  // Returns false if the note should be hidden by the current filter
  private passesFilter(note: NoteEvent): boolean {
    switch (this.opts.noteFilter) {
      case "white":
        return isWhite(note.midi);
      case "black":
        return isBlackKey(note.midi);
      case "c_only":
        return note.midi % 12 === 0;
      default:
        return true;
    }
  }

  /** Burst of dots shooting sideways from the note's left & right edges at impact. */
  private spawnBurst(cx: number, cy: number, noteW: number, color: number) {
    const count = 9 + Math.floor(Math.random() * 6);
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.particles.push({
        x: cx + side * (noteW * 0.5 + 1 + Math.random() * 3),
        y: cy,
        vx: side * (1.8 + Math.random() * 3.8),
        vy: -(0.5 + Math.random() * 2.8),
        size: 1.4 + Math.random() * 2.4,
        life: 1.0,
        decay: 0.024 + Math.random() * 0.018,
        gravity: 0.07,
        color,
        kind: "spark",
        phase: Math.random() * 6.28,
        curl: 0.05,
      });
    }
  }

  /**
   * Clavier look: layered burst when a note lands - tiny bright hot sparks,
   * medium drifting embers and a few soft bokeh specks, all rising.
   */
  private spawnSparks(cx: number, cy: number, noteW: number, color: number) {
    const lite = this.reduceMotion;
    const hot = mixColor(color, 0xffffff, 0.7);
    const warm = mixColor(color, 0xffffff, 0.3);
    // Hot sparks
    const nSpark = lite ? 8 : 16 + Math.floor(Math.random() * 6);
    for (let i = 0; i < nSpark; i++) {
      const up = Math.random() < 0.75;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * noteW * 0.9,
        y: cy - Math.random() * 3,
        vx: (Math.random() - 0.5) * (up ? 2.4 : 5.0),
        vy: up ? -(2.6 + Math.random() * 5.0) : -(0.4 + Math.random() * 1.6),
        size: 3 + Math.random() * 3.5,
        life: 1.0,
        decay: 0.022 + Math.random() * 0.016,
        gravity: 0.07,
        color: Math.random() < 0.4 ? 0xfff1d0 : hot,
        kind: "spark",
        phase: Math.random() * 6.28,
        curl: 0.03,
      });
    }
    // Embers: slower, drift and curl, live longer
    const nEmber = lite ? 3 : 8 + Math.floor(Math.random() * 4);
    for (let i = 0; i < nEmber; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * noteW,
        y: cy - Math.random() * 4,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -(0.9 + Math.random() * 1.8),
        size: 7 + Math.random() * 5,
        life: 1.0,
        decay: 0.008 + Math.random() * 0.006,
        gravity: 0.004,
        color: warm,
        kind: "ember",
        phase: Math.random() * 6.28,
        curl: 0.25 + Math.random() * 0.3,
      });
    }
    // Bokeh: big soft glowing specks
    const nBokeh = lite ? 1 : 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < nBokeh; i++) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * noteW * 1.4,
        y: cy - 4 - Math.random() * 10,
        vx: (Math.random() - 0.5) * 0.6,
        vy: -(0.25 + Math.random() * 0.45),
        size: 22 + Math.random() * 18,
        life: 1.0,
        decay: 0.009 + Math.random() * 0.005,
        gravity: 0,
        color: mixColor(color, 0xffffff, 0.15),
        kind: "bokeh",
        phase: Math.random() * 6.28,
        curl: 0.12,
      });
    }
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  /** Single sparkle drifting off the side of a falling bar (called each tick). */
  private spawnTrail(cx: number, cy: number, noteW: number, color: number) {
    if (Math.random() > 0.38) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.particles.push({
      x: cx + side * (noteW * 0.5),
      y: cy - Math.random() * 22,
      vx: side * (0.5 + Math.random() * 1.4),
      vy: -(0.2 + Math.random() * 1.0),
      size: 1.0 + Math.random() * 1.6,
      life: 1.0,
      decay: 0.04 + Math.random() * 0.03,
      gravity: 0.025,
      color,
      kind: "ember",
      phase: Math.random() * 6.28,
      curl: 0.04,
    });
  }

  private triggerFlash(cx: number, cy: number, w: number, color: number) {
    const f = this.flashes.find((f) => !f.active);
    if (f) f.trigger(cx, cy, w, color);
  }

  /** Returns true if the sustain pedal is active at `currentSeconds`. */
  private isSustainActive(currentSeconds: number): boolean {
    const ranges = this.opts.sustainRanges;
    if (!ranges) return false;
    for (const r of ranges) {
      if (r.startSeconds > currentSeconds) break; // ranges are sorted
      if (currentSeconds <= r.endSeconds) return true;
    }
    return false;
  }

  // ── Public API ────────────────────────────────────────────────────────────

  addNote(note: NoteEvent, currentSeconds: number) {
    this.wake();
    if (!this._initialized) return;
    if (this.active.has(note.id)) return;
    if (!this.passesFilter(note)) return;

    // Skip notes whose bottom edge has already scrolled 60 px below the hit line -
    // they would be recycled on the very next tick anyway, so don't waste a pool slot.
    // Threshold mirrors the recycle condition in tick(): bar.container.y > hitY + 60.
    //   barBottomPastHit = (currentSeconds - note.startSeconds) * pxPerSec - barHeight
    //   recycle if barBottomPastHit > 60
    {
      const pxPerSec = this.opts.height / this.opts.viewportSeconds;
      const minH = this.opts.minNoteHeight ?? 8;
      const barHeight = Math.max(minH, (note.endSeconds - note.startSeconds) * pxPerSec);
      const timePastHit = currentSeconds - note.startSeconds; // positive = note already started
      if (timePastHit * pxPerSec - barHeight > 60) return;
    }

    const bar = this.pool.pop();
    if (!bar) return; // pool exhausted (> POOL_SIZE notes visible at once)

    const { viewportSeconds, height } = this.opts;
    const white = isWhite(note.midi);
    const barWidth = Math.max(5, (white ? this.whiteW : this.blackW) - 2);
    const x = this.noteX(note.midi) + 1;

    const pxPerSec = height / viewportSeconds;
    const minH = this.opts.minNoteHeight ?? 8;
    const barHeight = Math.max(minH, (note.endSeconds - note.startSeconds) * pxPerSec);
    const timeUntilHit = note.startSeconds - currentSeconds;
    const startY = height - 4 - barHeight - timeUntilHit * pxPerSec;

    const base = this.opts.pitchPalette
      ? pitchColorNum(note.midi, this.opts.pitchPalette === "dark")
      : noteColor(note, this.opts.showHandColors, this.opts.colorTheme, this.opts.customColors);
    bar.configure(
      note,
      x,
      barWidth,
      startY,
      barHeight,
      this.getGradient(base),
      base,
      this.noteLabel(note),
      this.opts.noteCornerRadius ?? 4,
      this.opts.showNoteOutline ?? false
    );
    this.active.set(note.id, bar);
  }

  /**
   * Draw a still frame at `currentSeconds` (stopped, paused, after a seek):
   * the notes in view, as they'll be when playback starts there. The notes
   * already at the keys don't flash; rearmImpacts() lets them flash on play.
   */
  showStill(notes: NoteEvent[], currentSeconds: number) {
    for (const note of notes) this.addNote(note, currentSeconds);
    for (const bar of this.active.values()) {
      if (bar.note && bar.note.startSeconds <= currentSeconds + 0.02) bar.impactFired = true;
    }
    this.tick(currentSeconds);
  }

  /** Playback starts at `currentSeconds`: the notes starting there flash again. */
  rearmImpacts(currentSeconds: number) {
    for (const bar of this.active.values()) {
      if (bar.note && bar.note.startSeconds >= currentSeconds - 0.02) bar.impactFired = false;
    }
  }

  get highwayHeight(): number {
    return this.opts.height;
  }

  hasNote(id: string): boolean {
    return this.active.has(id);
  }

  /** How many notes are on the stage. */
  get noteCount() {
    return this.active.size;
  }

  tick(currentSeconds: number) {
    this.wake();
    if (!this._initialized) return;
    const { height, viewportSeconds } = this.opts;
    const pxPerSec = height / viewportSeconds;
    const hitY = height - 4;

    const minH = this.opts.minNoteHeight ?? 8;
    const cornerRadius = this.opts.noteCornerRadius ?? 4;
    const impactStyle = this.opts.impactStyle ?? "bloom";
    const doSustained = this.opts.showSustainedNotes ?? false;
    const sustainActive = doSustained && this.isSustainActive(currentSeconds);

    for (const [id, bar] of this.active) {
      if (!bar.note) continue;
      const barHeight = Math.max(minH, (bar.note.endSeconds - bar.note.startSeconds) * pxPerSec);
      const timeUntilHit = bar.note.startSeconds - currentSeconds;
      bar.container.y = hitY - barHeight - timeUntilHit * pxPerSec;
      bar.updateLabelY(bar.container.y, barHeight, height);
      // Hands practice (Both / Right / Left): the hand that is not practised is dimmed
      {
        const hands = useAppStore.getState().settings.activeHands;
        const h = bar.note.hand;
        const dim = !!hands && hands.size < 2 && (h === "left" || h === "right") && !hands.has(h);
        bar.container.alpha = dim ? 0.28 : 1;
      }

      // ── Impact effect ───────────────────────────────────────────────────────
      if (!bar.impactFired && impactStyle !== "off") {
        if (bar.container.y + barHeight >= hitY - 2) {
          bar.impactFired = true;
          const bw = isWhite(bar.note.midi) ? this.whiteW : this.blackW;
          const cx = bar.container.x + bw * 0.5;
          if (impactStyle === "bloom") this.triggerFlash(cx, hitY - 4, bw * 0.8, bar.baseColor);
          if (CLAVIER_LOOK) this.spawnSparks(cx, hitY - 2, bw, bar.baseColor);
          if (CLAVIER_LOOK) this.addBloom(cx, bw, bar.baseColor);
          else if (impactStyle === "side") this.spawnBurst(cx, hitY - 3, bw, bar.baseColor);
          // "trail" is handled continuously below
        }
      }

      // ── Trail particles ─────────────────────────────────────────────────────
      if (impactStyle === "trail") {
        const barTopY = bar.container.y;
        if (barTopY + barHeight < hitY && barTopY < hitY) {
          const bw = isWhite(bar.note.midi) ? this.whiteW : this.blackW;
          this.spawnTrail(
            bar.container.x + bw * 0.5,
            barTopY + barHeight * 0.35,
            bw,
            bar.baseColor
          );
        }
      }

      // ── Recycle ─────────────────────────────────────────────────────────────
      if (bar.container.y > hitY + 60) {
        // Transition into sustained-ghost tracking before recycling bar
        if (doSustained && sustainActive) {
          const timeAfterEnd = currentSeconds - bar.note.endSeconds;
          if (timeAfterEnd < 3.0) {
            this.sustainedNotes.set(id, {
              midi: bar.note.midi,
              baseColor: bar.baseColor,
              endSeconds: bar.note.endSeconds,
            });
          }
        }
        bar.reset();
        this.pool.push(bar);
        this.active.delete(id);
      }
    }

    // ── Sustained-note ghost indicators ──────────────────────────────────────
    this.sustainedNoteLayer.clear();
    if (doSustained && this.sustainedNotes.size > 0) {
      const sustainStillActive = this.isSustainActive(currentSeconds);
      const ghostH = 12;
      for (const [sid, sn] of this.sustainedNotes) {
        const timeAfterEnd = currentSeconds - sn.endSeconds;
        if (!sustainStillActive || timeAfterEnd >= 3.0) {
          this.sustainedNotes.delete(sid);
          continue;
        }
        const bw = Math.max(5, (isWhite(sn.midi) ? this.whiteW : this.blackW) - 2);
        const x = this.noteX(sn.midi) + 1;
        const r = Math.min(cornerRadius, bw * 0.25);
        // Fade out over the last second of the 3s window
        const alpha = Math.min(0.32, 0.32 * (1 - Math.max(0, timeAfterEnd - 2.0)));
        this.sustainedNoteLayer.roundRect(x, hitY - ghostH, bw, ghostH, r);
        this.sustainedNoteLayer.fill({ color: sn.baseColor, alpha });
      }
    }

    // Advance all active flashes - pass PIXI's normalized delta so animation
    // duration is frame-rate independent (1.0 = one 60fps frame).
    const dt = this.app.ticker.deltaTime;
    for (const f of this.flashes) {
      if (f.active) f.advance(dt);
    }

    // ── Leading-edge flash on bars crossing the strike line ────────────────
    if (CLAVIER_LOOK) {
      const dts = dt / 60;
      for (const bar of this.active.values()) {
        if (bar.impactFired) {
          bar.hitAge = bar.hitAge < 0 ? 0 : bar.hitAge + dts;
          bar.setHitFlash(bar.hitAge);
        }
      }
      this.updateBlooms(dts);
      this.updateStars(dts);
    }

    // ── Particles (additive glow sprites) ──────────────────────────────────
    if (this.particles.length > 0 || this.particleLayer.children.length > 0) {
      this.particles = this.particles.filter((p) => {
        p.phase += 0.08 * dt;
        p.x += (p.vx + Math.sin(p.phase) * p.curl) * dt;
        p.y += p.vy * dt;
        p.vy += p.gravity * dt;
        p.vx *= 1 - 0.01 * dt;
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          if (p.sprite) {
            p.sprite.visible = false;
            this.spritePool.push(p.sprite);
            p.sprite = undefined;
          }
          return false;
        }
        return true;
      });
      const tex = this.glowTex;
      for (const p of this.particles) {
        if (!tex) break;
        if (!p.sprite) {
          const sp = this.spritePool.pop() ?? new PIXI.Sprite();
          if (!sp.parent) this.particleLayer.addChild(sp);
          sp.anchor.set(0.5);
          p.sprite = sp;
        }
        const sp = p.sprite;
        sp.visible = true;
        sp.texture = tex[p.kind];
        sp.tint = p.color;
        sp.x = p.x;
        sp.y = p.y;
        // smooth alpha decay (ease-out), sparks flicker a little
        const l = p.life;
        const flick = p.kind === "spark" ? 0.8 + 0.2 * Math.sin(p.phase * 3.1) : 1;
        sp.alpha = Math.min(1, l * l * (3 - 2 * l) * (p.kind === "bokeh" ? 0.9 : 1.1)) * flick;
        const d = p.size * (p.kind === "spark" ? 0.6 + 0.4 * l : 1.15 - 0.15 * l);
        sp.width = d;
        sp.height = d;
      }
    }

    // Update measure number labels
    if (this.opts.showMeasureNums && this.opts.measureStarts?.length) {
      let li = 0;
      const labels = this.measureLayer.children as PIXI.Text[];
      const viewportSeconds = this.opts.viewportSeconds;
      for (let i = 0; i < this.opts.measureStarts.length && li < labels.length; i++) {
        const sec = this.opts.measureStarts[i];
        const timeUntil = sec - currentSeconds;
        if (timeUntil < -0.5 || timeUntil > viewportSeconds + 0.5) continue;
        const y = hitY - timeUntil * pxPerSec;
        if (y < -15 || y > height + 15) continue;
        const lbl = labels[li++];
        lbl.visible = true;
        lbl.text = String(i + 1);
        lbl.y = y - 10;
      }
      for (let i = li; i < labels.length; i++) (labels[i] as PIXI.Text).visible = false;
    } else {
      for (const c of this.measureLayer.children) (c as PIXI.Text).visible = false;
    }

    // ── Beat lines ──────────────────────────────────────────────────────────
    if ((this.opts.showBeatLines ?? false) && this.opts.beatStarts?.length) {
      this.beatLayer.clear();
      // Build a Set of measure-start times (×100 for int comparison) for styling
      const mSet = new Set((this.opts.measureStarts ?? []).map((s) => Math.round(s * 100)));
      for (const sec of this.opts.beatStarts) {
        const timeUntil = sec - currentSeconds;
        if (timeUntil < -0.3 || timeUntil > viewportSeconds + 0.3) continue;
        const y = Math.round(hitY - timeUntil * pxPerSec);
        if (y < 0 || y > height + 1) continue;
        const isMeasure = mSet.has(Math.round(sec * 100));
        const dark = this.opts.darkMode !== false;
        this.beatLayer.rect(0, y, this.opts.width, isMeasure ? 1.5 : 1);
        // Dark mode: light blue-gray at low opacity. Light mode: darker blue-gray at higher opacity.
        this.beatLayer.fill({
          color: dark ? 0x8896b8 : 0x4a5568,
          alpha: isMeasure ? (dark ? 0.2 : 0.35) : dark ? 0.08 : 0.15,
        });
      }
    } else if (!(this.opts.showBeatLines ?? false)) {
      this.beatLayer.clear();
    }

    // ── Sustain pedal - "Ped" / "✱" markers + left-edge connector line ────────
    // "Ped" appears at the press position (bottom of each range, reaches the hit
    // line first).  "✱" appears at the release position (top of range, arrives
    // later).  A 1px line connects them on the left edge - same layout as printed
    // sheet music pedal notation, without any full-width bands obscuring notes.
    if ((this.opts.showSustainPedal ?? false) && this.opts.sustainRanges?.length) {
      this.sustainLineLayer.clear();
      const pool = this.sustainTextLayer.children as PIXI.Text[];
      for (const t of pool) t.visible = false;
      let ti = 0;

      const LABEL_H = 16; // approximate text height + gap
      let prevRelY = -999; // Y of the last "✱" placed - guards Ped overlap from above

      for (const range of this.opts.sustainRanges) {
        const startTimeUntil = range.startSeconds - currentSeconds;
        const endTimeUntil = range.endSeconds - currentSeconds;
        if (endTimeUntil < -0.5 || startTimeUntil > viewportSeconds + 0.5) continue;

        // topY = release (end) - higher on canvas (later in time)
        // botY = press  (start) - lower on canvas (sooner, approaches hit line first)
        const topY = Math.max(0, hitY - endTimeUntil * pxPerSec);
        const botY = Math.min(height + 14, hitY - startTimeUntil * pxPerSec);
        if (botY <= topY) continue;

        // 1 px connecting line on the left edge
        this.sustainLineLayer.rect(9, topY, 1, botY - topY);
        this.sustainLineLayer.fill({ color: 0xa855f7, alpha: 0.55 });

        const pedY = Math.min(botY - 14, height - 14);
        const relY = Math.max(2, topY - 13);

        // "Ped" - skip if it would sit on top of the previous "✱"
        const pedClear = pedY - prevRelY > LABEL_H;
        if (pedClear && ti < pool.length && botY >= -4 && botY <= height + 14) {
          const t = pool[ti++];
          t.text = "Ped";
          t.y = pedY;
          t.visible = true;
        }

        // "✱" - only if the band is tall enough to show both labels without crowding
        const bandPx = botY - topY;
        if (bandPx >= LABEL_H * 2 && ti < pool.length && topY >= -4 && topY <= height) {
          const t = pool[ti++];
          t.text = "✱";
          t.y = relY;
          t.visible = true;
          prevRelY = relY;
        }
      }
    } else if (!(this.opts.showSustainPedal ?? false)) {
      this.sustainLineLayer.clear();
      for (const t of this.sustainTextLayer.children as PIXI.Text[]) t.visible = false;
    }
  }

  showGhost(note: NoteEvent | null) {
    this.wake();
    if (!note) {
      this.ghostBar.visible = false;
      return;
    }
    const white = isWhite(note.midi);
    const w = (white ? this.whiteW : this.blackW) - 2;
    const x = this.noteX(note.midi) + 1;
    this.ghostBar.clear();
    this.ghostBar.roundRect(x, this.opts.height - 22, w, 16, 3);
    this.ghostBar.fill({ color: 0x6366f1, alpha: 0.5 });
    this.ghostBar.visible = true;
  }

  reset() {
    this.wake();
    for (const [, bar] of this.active) {
      bar.reset();
      this.pool.push(bar);
    }
    this.active.clear();
    // Impact flashes only advance while ticking: one left over would hang there
    for (const f of this.flashes) if (f.active) f.reset();
    this.particles = [];
    this.clearParticles();
    this.sustainedNotes.clear();
    this.sustainedNoteLayer?.clear();
    this.ghostBar.visible = false;
  }

  /**
   * Fade the stage from transparent to fully opaque over `durationMs`.
   * Call this when playback starts from a stopped state so the first notes
   * materialize gently rather than snapping into view.
   */
  fadeIn(durationMs = 420) {
    this.wake(durationMs + 200);
    if (!this._initialized) return;
    this.app.stage.alpha = 0;
    // Frames at 60 fps; clamp to at least 1 to avoid division by zero.
    const frames = Math.max(1, Math.round((durationMs / 1000) * 60));
    const step = 1 / frames;
    const onTick = () => {
      const next = Math.min(1, this.app.stage.alpha + step);
      this.app.stage.alpha = next;
      if (next >= 1) this.app.ticker.remove(onTick);
    };
    this.app.ticker.remove(onTick); // guard against double-call
    this.app.ticker.add(onTick);
  }

  setOptions(opts: Partial<FallingNotesOptions>) {
    this.wake();
    // Check whether any colour-affecting option actually CHANGED before merging,
    // because "x in opts" is always true when callers always pass the full options
    // object - triggering spurious resets that wipe all visible note bars.
    const needsReset =
      ("colorTheme" in opts && opts.colorTheme !== this.opts.colorTheme) ||
      ("customColors" in opts && opts.customColors !== this.opts.customColors) ||
      ("pitchPalette" in opts && opts.pitchPalette !== this.opts.pitchPalette) ||
      ("noteFilter" in opts && opts.noteFilter !== this.opts.noteFilter) ||
      ("showHandColors" in opts && opts.showHandColors !== this.opts.showHandColors) ||
      ("useFlats" in opts && opts.useFlats !== this.opts.useFlats) ||
      ("fallingNotesLabelMode" in opts &&
        opts.fallingNotesLabelMode !== this.opts.fallingNotesLabelMode) ||
      ("showNoteOutline" in opts && opts.showNoteOutline !== this.opts.showNoteOutline);

    // Fingering toggle is cheaper - re-label active bars in place rather than
    // resetting (which would briefly clear all bars from the screen).
    const fingeringChanged =
      "showFingering" in opts && opts.showFingering !== this.opts.showFingering;

    Object.assign(this.opts, opts);
    if (!this._initialized) return;

    if (needsReset) {
      for (const g of this.gradientCache.values()) g.destroy();
      this.gradientCache.clear();
      this.reset();
    } else if (fingeringChanged) {
      for (const [, bar] of this.active) {
        if (bar.note) bar.relabel(this.noteLabel(bar.note));
      }
    }
    if ("showGrid" in opts) this.gridLayer.visible = !!opts.showGrid;
    if ("impactStyle" in opts) {
      this.particles = [];
      this.clearParticles();
    }
    if ("darkMode" in opts) this.drawHitLine();
    if ("showBeatLines" in opts && !opts.showBeatLines) this.beatLayer.clear();
    if ("showSustainPedal" in opts && !opts.showSustainPedal) {
      this.sustainLineLayer.clear();
      for (const t of this.sustainTextLayer.children as PIXI.Text[]) t.visible = false;
    }
    // Turning off sustained notes: discard ghost state and clear the layer
    if ("showSustainedNotes" in opts && !opts.showSustainedNotes) {
      this.sustainedNotes.clear();
      this.sustainedNoteLayer?.clear();
    }
  }

  resize(width: number, height: number) {
    this.wake();
    if (!this._initialized) return;
    this.opts.width = width;
    this.opts.height = height;
    labelResolution = notesResolution(
      width,
      height,
      window.devicePixelRatio || 1,
      this.noteQuality
    );
    this.app.renderer.resize(width, height, labelResolution);
    this.computeLayout();
    this.reset();
    this.drawHitLine();
    if (CLAVIER_LOOK) this.drawSky();
  }

  private clearParticles() {
    for (const p of this.particles) {
      if (p.sprite) {
        p.sprite.visible = false;
        this.spritePool.push(p.sprite);
      }
    }
    this.particles = [];
    for (const b of this.blooms) {
      b.glow.visible = false;
      b.core.visible = false;
    }
    this.blooms = [];
  }

  /** Strike line bloom above a key that was just hit. */
  private addBloom(cx: number, w: number, color: number) {
    if (!this.glowTex) return;
    let b = this.blooms.find((x) => !x.glow.visible);
    if (!b) {
      const glow = new PIXI.Sprite(this.glowTex.bokeh);
      const core = new PIXI.Sprite(this.glowTex.ember);
      glow.anchor.set(0.5);
      core.anchor.set(0.5);
      this.bloomLayer.addChild(glow, core);
      b = { x: cx, w, color, age: 0, glow, core };
      this.blooms.push(b);
    }
    Object.assign(b, { x: cx, w, color, age: 0 });
    b.glow.visible = true;
    b.core.visible = true;
  }

  private updateBlooms(dts: number) {
    const y = this.opts.height - 3;
    for (const b of this.blooms) {
      if (!b.glow.visible) continue;
      b.age += dts;
      const t = b.age / 0.55;
      if (t >= 1) {
        b.glow.visible = false;
        b.core.visible = false;
        continue;
      }
      const fade = (1 - t) * (1 - t);
      b.glow.tint = b.color;
      b.glow.x = b.x;
      b.glow.y = y - 2;
      b.glow.width = b.w * (3.2 + t * 1.6);
      b.glow.height = b.w * (1.6 + t * 0.8);
      b.glow.alpha = 0.75 * fade;
      b.core.tint = mixColor(b.color, 0xffffff, 0.7);
      b.core.x = b.x;
      b.core.y = y;
      b.core.width = b.w * (1.3 + t * 0.6);
      b.core.height = 10 + t * 6;
      b.core.alpha = 0.95 * fade;
    }
  }

  private updateStars(dts: number) {
    if (this.reduceMotion || this.stars.length === 0) return;
    this.skyTime += dts;
    for (const st of this.stars) {
      st.s.alpha = st.base * (0.55 + 0.45 * Math.sin(this.skyTime * st.speed + st.phase));
    }
    // keep drawing while stars twinkle during playback
    this.wake(200);
  }

  destroy() {
    window.removeEventListener("piano-hero-live-sky", this.onLiveSky);
    window.removeEventListener("piano-hero-sky-look", this.onSkyLook);
    if (!this._initialized) return;
    for (const g of this.gradientCache.values()) g.destroy();
    this.gradientCache.clear();
    this.app.destroy(false, { children: true });
  }
}
