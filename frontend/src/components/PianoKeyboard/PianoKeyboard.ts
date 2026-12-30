import * as PIXI from "pixi.js";
import { isBlackKey, midiToPitch, midiToNoteName } from "@bach-to-basics/shared";
import type { NoteEvent } from "@bach-to-basics/shared";
import type { CustomColors, NoteLabelMode } from "../../store/useAppStore";
import { lighten, hexToNum } from "../../utils/colorUtils";
import { renderOnDemand } from "../../utils/renderOnDemand";
import { textColorOn } from "../../utils/sheetNoteLabels";
import type { FingerCue } from "../../utils/fingerCues";
import { pitchColorNum, type PitchPalette } from "../../utils/pitchColors";
import { keySticker, stickerOutline } from "../../utils/keyStickers";

// ── Layout constants ──────────────────────────────────────────────────────────
// Yamaha PSS-A50: 37 keys, C2 to C5 by default (owner's manual, keyboard diagram p.12)
const MIDI_MIN = 36; // C2
const MIDI_MAX = 72; // C5

function isWhite(midi: number) {
  return !isBlackKey(midi);
}
const WHITE_COUNT = Array.from({ length: MIDI_MAX - MIDI_MIN + 1 }, (_, i) => MIDI_MIN + i).filter(
  isWhite
).length;

// ── Color tokens ──────────────────────────────────────────────────────────────
const C_WHITE_TOP = 0x5d6874; // Clavier look: deeper grey-blue keys, shadow at key hinge
const C_WHITE_MID = 0x808b98; // Clavier look: deeper grey-blue main key face
const C_WHITE_BTM = 0x6a7581; // Clavier look: deeper grey-blue front edge

const C_BORDER = 0x9a9a90;
const C_LABEL = 0x0b0f14; // near-black: readable on the grey-blue keys

// Active state colors (hand-aware)
const C_PLAYBACK = 0x6366f1;
const C_INPUT = 0x22c55e;
const C_LEFT = 0x3b82f6;
const C_RIGHT = 0xef4444;

// ── Gradient factory ──────────────────────────────────────────────────────────
function lg(stops: Array<[number, number | string]>): PIXI.FillGradient {
  return new PIXI.FillGradient({
    type: "linear",
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    textureSpace: "local",
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  });
}

// ── Key color factories (themed) ──────────────────────────────────────────────
function whiteKeyColors(ivory: boolean): { top: number; mid: number; btm: number } {
  return ivory
    ? { top: 0x6a6f72, mid: 0x8a8f90, btm: 0x767b7d }
    : { top: C_WHITE_TOP, mid: C_WHITE_MID, btm: C_WHITE_BTM };
}

// Pre-built gradient factories for the ~10 possible states
const GRAD = {
  whiteNormal: (ivory: boolean) => {
    const c = whiteKeyColors(ivory);
    return lg([
      [0, c.top],
      [0.07, c.mid],
      [0.88, c.mid],
      [1, c.btm],
    ]);
  },
  // Horizontal overlay: soft shadow down each side, transparent in the middle.
  // Overlaid on the (vertical) white-key gradient, it makes each white key read
  // as rounded / raised instead of a flat slab - the main "fuller, more real"
  // cue (black keys sit between white keys and cast a soft shadow onto them).
  whiteSideShade: () =>
    new PIXI.FillGradient({
      type: "linear",
      start: { x: 0, y: 0 },
      end: { x: 1, y: 0 },
      textureSpace: "local",
      colorStops: [
        { offset: 0, color: "rgba(0,0,0,0.10)" },
        { offset: 0.16, color: "rgba(0,0,0,0)" },
        { offset: 0.84, color: "rgba(0,0,0,0)" },
        { offset: 1, color: "rgba(0,0,0,0.10)" },
      ],
    }),
  // Subtle dimension via the gradient alone: a soft sheen at the top, dark
  // body, and a slightly lighter "front lip" at the bottom so the key isn't a
  // flat 100% black slab. (Kept restrained - stronger glossy/face attempts read
  // as plasticky on our renderer.)
  blackNormal: () =>
    lg([
      [0, 0x34343f], // top sheen - catches a bit of light
      [0.18, 0x1c1c24],
      [0.82, 0x141419], // darkest part of the body
      [1, 0x3a3a46], // lighter front lip at the bottom
    ]),
  activeWhite: (base: number) =>
    lg([
      [0, 0x050508], // deep hinge shadow
      [0.12, lighten(base, 0.58)],
      [0.22, base],
      [0.83, base],
      [1, lighten(base, 1.45)], // bright front lip
    ]),
  activeBlack: (base: number) =>
    lg([
      [0, lighten(base, 0.6)],
      [0.5, base],
      [1, lighten(base, 1.5)],
    ]),
};

export interface PianoKeyboardOptions {
  width: number;
  height: number;
  noteLabelMode: NoteLabelMode;
  pianoTheme: "white" | "ivory";
  showFingering: boolean;
  showHandColors: boolean;
  useFlats: boolean;
  customColors?: CustomColors;
  /** Light pressed keys by pitch with this palette instead of by hand (null: off) */
  pitchPalette?: PitchPalette | null;
  /** Computer-keyboard letters per MIDI key (null/empty: none shown) */
  computerLabels?: ReadonlyMap<number, string> | null;
  /** Coloured note stickers at the bottom of the keys (PSS-A50 stickers), default on */
  stickers?: boolean;
  onKeyPress?: (midi: number, timeStamp?: number) => void;
  onKeyRelease?: (midi: number) => void;
}

interface KeyState {
  playbackActive: boolean;
  inputActive: boolean;
  hand: "left" | "right" | null;
  finger: number | null;
  hovered: boolean;
}

// ── Main class ────────────────────────────────────────────────────────────────
export class PianoKeyboard {
  app: PIXI.Application;
  private _initialized = false;

  private keyContainers = new Map<number, PIXI.Container>();
  private keys = new Map<number, PIXI.Graphics>();
  private keyLabels = new Map<number, PIXI.Text>();
  /** Computer-keyboard letter badge per key (only visible when the option is on) */
  private computerBadges = new Map<
    number,
    { box: PIXI.Container; bg: PIXI.Graphics; text: PIXI.Text }
  >();
  /** Finger badge per key (circle + number), shown for the current finger cues */
  private fingerBadges = new Map<
    number,
    { box: PIXI.Container; bg: PIXI.Graphics; text: PIXI.Text }
  >();
  /** Note sticker per key (rounded sticker + big letter) */
  private stickers = new Map<
    number,
    {
      box: PIXI.Container;
      bg: PIXI.Graphics;
      text: PIXI.Text;
      w: number;
      h: number;
      fontPx: number;
    }
  >();
  private cues = new Map<number, FingerCue>();
  /** Key previewed from the sheet (Pencil/mouse hovering a note), tinted in its hand colour */
  private preview: { midi: number; hand: FingerCue["hand"] } | null = null;
  private keyStates = new Map<number, KeyState>();
  /** Next key glow: keys of the upcoming notes (~0.5 s before), with their hand */
  private nextGlow = new Map<number, "left" | "right" | "unknown">();
  private opts: PianoKeyboardOptions;

  private whiteW = 0;
  private whiteH = 0;
  private blackW = 0;
  private blackH = 0;
  private keyX = new Map<number, number>();

  // Gradient cache - keyed by "white|black-normal|#hexcolor"
  private gradCache = new Map<string, PIXI.FillGradient>();

  // Drag-to-play tracking
  private isPointerDown = false;
  private dragKeys = new Set<number>();
  private readonly onWindowPointerUp: (e: PointerEvent) => void;

  constructor(_canvas: HTMLCanvasElement, opts: PianoKeyboardOptions) {
    this.opts = opts;
    this.app = new PIXI.Application();
    this.onWindowPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      this.isPointerDown = false;
      for (const m of this.dragKeys) this.opts.onKeyRelease?.(m);
      this.dragKeys.clear();
    };
  }

  /** Keeps the canvas redrawing for a moment; it sleeps when nothing changes. */
  private wake: (forMs?: number) => void = () => {};

  async init(canvas: HTMLCanvasElement) {
    await this.app.init({
      canvas,
      width: this.opts.width,
      height: this.opts.height,
      backgroundAlpha: 0,
      antialias: true,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
      ...(import.meta.env.DEV ? { preserveDrawingBuffer: true } : {}),
    });
    window.addEventListener("pointerup", this.onWindowPointerUp);
    this.computeLayout();
    this.drawKeys();
    this._initialized = true;
    // Redraw only while something changes (see renderOnDemand)
    this.wake = renderOnDemand(this.app);
    this.wake();
  }

  // ── Layout ────────────────────────────────────────────────────────────────

  private computeLayout() {
    const { width, height } = this.opts;
    this.whiteW = width / WHITE_COUNT;
    this.whiteH = height;
    this.blackW = this.whiteW * 0.58;
    this.blackH = height * 0.6;

    let wi = 0;
    for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
      if (isWhite(midi)) {
        this.keyX.set(midi, wi * this.whiteW);
        wi++;
      }
    }
    for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
      if (!isWhite(midi)) {
        const lx = this.keyX.get(midi - 1) ?? 0;
        this.keyX.set(midi, lx + this.whiteW - this.blackW / 2);
      }
    }
  }

  private drawKeys() {
    this.wake();
    const root = new PIXI.Container();
    const whiteLayer = new PIXI.Container();
    const blackLayer = new PIXI.Container();

    for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi++) {
      const white = isWhite(midi);
      const x = this.keyX.get(midi) ?? 0;
      const w = white ? this.whiteW : this.blackW;
      const h = white ? this.whiteH : this.blackH;

      const container = new PIXI.Container();
      container.x = x;
      container.interactive = true;
      container.cursor = "pointer";

      // Draw shape
      const g = new PIXI.Graphics();
      this.paintKey(g, w, h, white, false, null, null, false);
      container.addChild(g);

      // Note label (created for every key; text/visibility set by noteLabelMode)
      {
        const labelStr = this.noteLabel(midi);
        const lFontSz = white ? Math.max(9, this.whiteW * 0.5) : Math.max(7, this.blackW * 0.6);
        const label = new PIXI.Text({
          text: labelStr,
          style: {
            fontSize: lFontSz,
            fill: white ? C_LABEL : 0xaaaaaa,
            fontFamily: "Space Grotesk, system-ui, sans-serif",
            fontWeight: "700",
          },
        });
        label.anchor.set(0.5, 1);
        label.x = w / 2;
        label.y = white ? h - 5 : h - 3;
        label.visible = labelStr.length > 0;
        container.addChild(label);
        this.keyLabels.set(midi, label);
      }

      // Note sticker at the bottom of the key (Piano Hero 37)
      {
        const box = new PIXI.Container();
        const bg = new PIXI.Graphics();
        const text = new PIXI.Text({
          text: "",
          style: {
            fontSize: 12,
            fill: 0x000000,
            fontFamily: "Space Grotesk, system-ui, sans-serif",
            fontWeight: "700",
          },
        });
        text.anchor.set(0.5, 0.5);
        box.addChild(bg, text);
        box.eventMode = "none";
        container.addChild(box);
        this.stickers.set(midi, { box, bg, text, w: 0, h: 0, fontPx: 0 });
      }

      // Computer-keyboard letter (top of the key; hidden unless the option is on)
      {
        const box = new PIXI.Container();
        box.visible = false;
        const bg = new PIXI.Graphics();
        const text = new PIXI.Text({
          text: "",
          style: {
            fontSize: 10,
            fill: 0x111827,
            fontFamily: "Space Grotesk, system-ui, sans-serif",
            fontWeight: "700",
          },
        });
        text.anchor.set(0.5, 0.5);
        box.addChild(bg, text);
        container.addChild(box);
        this.computerBadges.set(midi, { box, bg, text });
      }

      // Finger badge (filled in by updateBadge from the current finger cues).
      // Inside the key's container, so it moves with the key-press animation.
      {
        const box = new PIXI.Container();
        box.x = w / 2;
        box.y = white ? h * 0.62 : h * 0.7;
        box.visible = false;
        const bg = new PIXI.Graphics();
        const text = new PIXI.Text({
          text: "",
          style: {
            fontSize: 10,
            fill: 0xffffff,
            fontFamily: "Space Grotesk, system-ui, sans-serif",
            fontWeight: "700",
          },
        });
        text.anchor.set(0.5, 0.5);
        box.addChild(bg, text);
        container.addChild(box);
        this.fingerBadges.set(midi, { box, bg, text });
      }

      // Click + drag-to-play handlers
      container.on("pointerdown", (e: PIXI.FederatedPointerEvent) => {
        this.isPointerDown = true;
        if (!this.dragKeys.has(midi)) {
          this.opts.onKeyPress?.(
            midi,
            (e?.nativeEvent as { timeStamp?: number } | undefined)?.timeStamp ?? e?.timeStamp
          );
          this.dragKeys.add(midi);
        }
      });
      container.on("pointerover", (e: PIXI.FederatedPointerEvent) => {
        if (this.isPointerDown && !this.dragKeys.has(midi)) {
          this.opts.onKeyPress?.(
            midi,
            (e?.nativeEvent as { timeStamp?: number } | undefined)?.timeStamp ?? e?.timeStamp
          );
          this.dragKeys.add(midi);
        }
        // Hover highlight
        const st = this.keyStates.get(midi);
        if (st && !st.hovered) {
          st.hovered = true;
          this.redrawKey(midi);
        }
      });
      container.on("pointerout", () => {
        if (this.dragKeys.has(midi)) {
          this.opts.onKeyRelease?.(midi);
          this.dragKeys.delete(midi);
        }
        // Remove hover highlight
        const st = this.keyStates.get(midi);
        if (st && st.hovered) {
          st.hovered = false;
          this.redrawKey(midi);
        }
      });

      this.keys.set(midi, g);
      this.keyContainers.set(midi, container);
      this.keyStates.set(midi, {
        playbackActive: false,
        inputActive: false,
        hand: null,
        finger: null,
        hovered: false,
      });

      if (white) whiteLayer.addChild(container);
      else blackLayer.addChild(container);
    }

    root.addChild(whiteLayer, blackLayer);
    this.app.stage.addChild(root);
    // Rebuilt keys (e.g. after a resize) get the current cues back
    for (const midi of this.cues.keys()) this.updateBadge(midi);
    for (const midi of this.computerBadges.keys()) this.updateComputerBadge(midi);
    this.updateStickers();
  }

  private stickersOn(): boolean {
    return this.opts.stickers !== false;
  }

  /** Draw (or hide) the note stickers and keep the plain note labels from overlapping them. */
  private updateStickers() {
    const on = this.stickersOn();
    for (const [midi, st] of this.stickers) {
      const white = isWhite(midi);
      const kw = white ? this.whiteW : this.blackW;
      const kh = white ? this.whiteH : this.blackH;
      if (!on) {
        st.box.visible = false;
        continue;
      }
      const info = keySticker(midi);
      let w: number, h: number, font: number, bottom: number;
      if (white) {
        w = Math.min(kw * 0.8, 44);
        h = Math.min(w * 1.08, kh * 0.36);
        font = Math.max(9, Math.min(w * 0.66, h * 0.66));
        bottom = 5;
      } else {
        // Sharps as large as the black key allows (about 11 px or more on a phone)
        w = Math.min(kw * 0.94, 34);
        h = Math.min(w * 1.05, kh * 0.56);
        font = Math.max(8, Math.min(w * 0.64, h * 0.7));
        bottom = 3;
      }
      const r = Math.min(w, h) * 0.24;
      st.bg.clear();
      // small shadow under the sticker
      st.bg
        .roundRect(-w / 2, -h / 2 + 1.5, w, h, r)
        .fill({ color: 0x000000, alpha: white ? 0.22 : 0.45 });
      if (white) {
        st.bg.roundRect(-w / 2, -h / 2, w, h, r).fill(0xffffff);
        st.bg.roundRect(-w / 2, -h / 2, w, h, r).stroke({ width: 1, color: 0x000000, alpha: 0.18 });
      } else {
        st.bg.roundRect(-w / 2, -h / 2, w, h, r).fill(0x1c1c1c);
        st.bg.roundRect(-w / 2, -h / 2, w, h, r).stroke({ width: 1, color: 0xffffff, alpha: 0.38 });
      }
      st.text.text = info.label;
      st.text.style.fontSize = font;
      st.text.style.fill = hexToNum(info.textColor);
      // Thin dark outline of the same hue on white-key letters (low-contrast A, F, E, B)
      st.text.style.stroke = white
        ? {
            color: hexToNum(stickerOutline(info.textColor)),
            width: Math.max(1, font * 0.07),
            join: "round",
          }
        : { color: 0x1c1c1c, width: 0 };
      st.box.x = kw / 2;
      st.box.y = kh - bottom - h / 2;
      // Black key: cancel the 3 px press shift so the sticker stays where it sat
      // at rest (0.24 px above the white stickers) instead of covering their corners.
      if (!white) {
        const state = this.keyStates.get(midi);
        if (state && (state.playbackActive || state.inputActive)) st.box.y -= 3;
      }
      st.box.visible = true;
      st.w = w;
      st.h = h;
      st.fontPx = font;
    }
    // Plain note labels sit at the bottom too: hide them while stickers are shown
    for (const [midi, label] of this.keyLabels) {
      const text = this.noteLabel(midi);
      label.text = text;
      label.visible = !on && text.length > 0;
    }
  }

  private placeBlackSticker(midi: number, pressOffset: number) {
    const st = this.stickers.get(midi);
    if (!st || isWhite(midi)) return;
    st.box.y = this.blackH - 3 - st.h / 2 - pressOffset;
  }

  /** Write the sticker layout on the keyboard element (read by tests). */
  publishStickers() {
    const el = (this.app.canvas as HTMLCanvasElement | undefined)?.parentElement;
    if (el?.hasAttribute("data-piano-keyboard"))
      el.setAttribute("data-stickers", JSON.stringify(this.stickerReport()));
  }

  /** Sticker layout for tests and debugging (CSS px, relative to the keyboard). */
  stickerReport() {
    const on = this.stickersOn();
    const keys: unknown[] = [];
    if (on) {
      for (const [midi, st] of this.stickers) {
        const white = isWhite(midi);
        const kw = white ? this.whiteW : this.blackW;
        const kh = white ? this.whiteH : this.blackH;
        const x = this.keyX.get(midi) ?? 0;
        const info = keySticker(midi);
        // Real press offset from the rendered key container (0 when idle).
        const pressY = this.keyContainers.get(midi)?.y ?? 0;
        const state = this.keyStates.get(midi);
        keys.push({
          midi,
          label: info.label,
          color: info.color,
          textColor: info.textColor,
          background: info.background,
          fontPx: Math.round(st.fontPx * 10) / 10,
          pressed: !!(state && (state.playbackActive || state.inputActive)),
          pressY,
          box: { x: st.box.x - st.w / 2, y: st.box.y - st.h / 2 + pressY, w: st.w, h: st.h },
          key: { x, y: pressY, w: kw, h: kh },
        });
      }
    }
    return { on, keys };
  }

  // ── Painting ──────────────────────────────────────────────────────────────

  private getGrad(key: string, factory: () => PIXI.FillGradient): PIXI.FillGradient {
    let g = this.gradCache.get(key);
    if (!g) {
      g = factory();
      this.gradCache.set(key, g);
    }
    return g;
  }

  private paintKey(
    g: PIXI.Graphics,
    w: number,
    h: number,
    white: boolean,
    active: boolean,
    activeColor: number | null,
    _hand: "left" | "right" | null,
    hovered = false
  ) {
    g.clear();
    const r = white ? 4 : 3;

    const ivory = this.opts.pianoTheme === "ivory";

    let fill: PIXI.FillGradient | number;
    if (!active) {
      fill = white
        ? this.getGrad(ivory ? "wn-iv" : "wn", () => GRAD.whiteNormal(ivory))
        : this.getGrad("bn", GRAD.blackNormal);
    } else {
      const base = activeColor ?? C_PLAYBACK;
      const hexKey = (white ? "aw" : "ab") + base.toString(16);
      fill = white
        ? this.getGrad(hexKey, () => GRAD.activeWhite(base))
        : this.getGrad(hexKey, () => GRAD.activeBlack(base));
    }

    // Main shape
    g.roundRect(0.5, 0.5, w - 1, h - 1, r);
    g.fill(fill);

    // ── Active white key: depth / pressed look ─────────────────────────────
    if (active && white) {
      // Keybed shadow strip at bottom (felt bumper contact)
      g.rect(1, h - 4, w - 2, 4);
      g.fill({ color: 0x000000, alpha: 0.4 });
      // Side edge depth shadows
      g.rect(0.5, h * 0.08, 2, h * 0.88);
      g.fill({ color: 0x000000, alpha: 0.1 });
      g.rect(w - 2.5, h * 0.08, 2, h * 0.88);
      g.fill({ color: 0x000000, alpha: 0.1 });
    }

    // ── Inactive white key: soft side shading for a rounded, fuller look ────
    if (white && !active) {
      g.roundRect(0.5, 0.5, w - 1, h - 1, r);
      g.fill(this.getGrad("wshade", GRAD.whiteSideShade));
    }

    // White highlight strip at top of active black keys
    if (active && !white && h > 10) {
      g.roundRect(1, 1, w - 2, Math.min(h * 0.12, 6), r * 0.4);
      g.fill({ color: 0xffffff, alpha: 0.28 });
      // Subtle colored glow at bottom of active black key
      g.rect(1, h - 5, w - 2, 4);
      g.fill({ color: activeColor ?? C_PLAYBACK, alpha: 0.25 });
    }

    // Clavier look: soft light spill from the strike line onto the top of a pressed key
    if (active && activeColor !== null && h > 12) {
      const spill = Math.min(h * 0.28, 26);
      for (const [f, a] of [
        [1, 0.16],
        [0.6, 0.22],
        [0.28, 0.34],
      ] as Array<[number, number]>) {
        g.rect(1, 0.5, w - 2, spill * f);
        g.fill({ color: activeColor, alpha: a });
      }
      g.rect(1, 0.5, w - 2, 2);
      g.fill({ color: 0xffffff, alpha: 0.45 });
    }

    // Border
    if (white) {
      g.roundRect(0.5, 0.5, w - 1, h - 1, r);
      g.stroke({ width: 1, color: active ? 0x00000033 : C_BORDER });
    }

    // Black key inner shadow on left/right edges (inactive)
    if (!white && !active) {
      g.rect(0, 4, 1, h - 8);
      g.fill({ color: 0x000000, alpha: 0.35 });
      g.rect(w - 1, 4, 1, h - 8);
      g.fill({ color: 0x000000, alpha: 0.35 });
    }

    // Hover overlay - subtle white sheen on non-active keys
    if (hovered && !active) {
      if (white) {
        g.roundRect(0.5, 0.5, w - 1, h - 1, r);
        g.fill({ color: 0xffffff, alpha: 0.22 });
      } else {
        g.roundRect(1, 1, w - 2, h - 2, r);
        g.fill({ color: 0xffffff, alpha: 0.14 });
      }
    }
  }

  private redrawKey(midi: number) {
    this.wake();
    const g = this.keys.get(midi);
    const state = this.keyStates.get(midi);
    const cont = this.keyContainers.get(midi);
    if (!g || !state || !cont) return;

    const white = isWhite(midi);
    const w = white ? this.whiteW : this.blackW;
    const h = white ? this.whiteH : this.blackH;
    const active = state.playbackActive || state.inputActive;

    // 3D press: shift container down when active
    const pressOffset = active ? (white ? 5 : 3) : 0;
    cont.y = pressOffset;
    if (!white && this.stickersOn()) this.placeBlackSticker(midi, pressOffset);
    this.publishStickers();

    let color: number | null = null;
    if (active) {
      const cc = this.opts.customColors;
      if (this.opts.pitchPalette) {
        color = pitchColorNum(midi, this.opts.pitchPalette === "dark");
      } else if (this.opts.showHandColors && state.hand) {
        color =
          state.hand === "left"
            ? cc
              ? hexToNum(cc.leftHand)
              : C_LEFT
            : cc
              ? hexToNum(cc.rightHand)
              : C_RIGHT;
      } else if (state.inputActive) {
        color = C_INPUT;
      } else {
        color = cc ? hexToNum(cc.unknown) : C_PLAYBACK;
      }
    }

    this.paintKey(g, w, h, white, active, color, state.hand, !active && state.hovered);

    // Next key glow: soft hand-coloured wash + inner outline on a key that is not pressed
    const glowHand = this.nextGlow.get(midi);
    if (glowHand !== undefined && !active) {
      const cc = this.opts.customColors;
      const tint = hexToNum(
        glowHand === "left" ? (cc?.leftHand ?? "#4fc3dc") : (cc?.rightHand ?? "#f2d21b")
      );
      g.roundRect(1.5, 1.5, w - 3, h - 3, 3);
      g.fill({ color: tint, alpha: white ? 0.3 : 0.42 });
      const band = Math.min(h * 0.22, 18);
      g.rect(2, 1.5, w - 4, band);
      g.fill({ color: tint, alpha: 0.35 });
      g.roundRect(2.5, 2.5, w - 5, h - 5, 3);
      g.stroke({ width: 2.5, color: tint, alpha: 0.95 });
    }
    // Preview tint (a note hovered on the sheet): a clear hand-coloured wash
    if (this.preview?.midi === midi && !active) {
      const tint = hexToNum(this.badgeColor(this.preview.hand));
      g.roundRect(1, 1, w - 2, h - 2, 3);
      g.fill({ color: tint, alpha: white ? 0.45 : 0.6 });
      g.roundRect(1, 1, w - 2, h - 2, 3);
      g.stroke({ width: 2, color: tint, alpha: 0.95 });
    }
  }

  /** Next key glow: set the upcoming keys (empty map clears). Repaints only changed keys. */
  setNextGlow(next: Map<number, "left" | "right" | "unknown">) {
    const changed = new Set<number>();
    for (const [m, h] of this.nextGlow) if (next.get(m) !== h) changed.add(m);
    for (const [m, h] of next) if (this.nextGlow.get(m) !== h) changed.add(m);
    if (!changed.size) return;
    this.nextGlow = new Map(next);
    for (const m of changed) this.redrawKey(m);
  }

  /** Highlight the key of a note previewed on the sheet (null clears it). */
  setPreview(midi: number | null, hand: FingerCue["hand"] | null) {
    const old = this.preview?.midi ?? null;
    this.preview = midi === null ? null : { midi, hand: hand ?? "unknown" };
    if (old !== null && old !== midi) this.redrawKey(old);
    if (midi !== null) this.redrawKey(midi);
  }

  /**
   * Show finger badges for these keys (MIDI -> finger + hand), replacing the
   * previous set. Only keys whose badge actually changes are redrawn.
   */
  setFingerCues(cues: Map<number, FingerCue>) {
    const changed = new Set<number>();
    for (const [midi, c] of cues) {
      const old = this.cues.get(midi);
      if (!old || old.finger !== c.finger || old.hand !== c.hand) changed.add(midi);
    }
    for (const midi of this.cues.keys()) if (!cues.has(midi)) changed.add(midi);
    this.cues = new Map(cues);
    for (const midi of changed) this.updateBadge(midi);
  }

  private badgeColor(hand: FingerCue["hand"]): string {
    if (!this.opts.showHandColors) return "#64748b";
    const cc = this.opts.customColors;
    const hex = (n: number) => `#${n.toString(16).padStart(6, "0")}`;
    if (hand === "left") return cc?.leftHand ?? hex(C_LEFT);
    if (hand === "right") return cc?.rightHand ?? hex(C_RIGHT);
    return cc?.unknown ?? hex(C_PLAYBACK);
  }

  private updateBadge(midi: number) {
    const badge = this.fingerBadges.get(midi);
    if (!badge) return;
    const cue = this.opts.showFingering ? this.cues.get(midi) : undefined;
    this.wake();
    if (!cue) {
      badge.box.visible = false;
      return;
    }
    const white = isWhite(midi);
    const d = white ? Math.min(this.whiteW * 0.8, 24) : Math.min(this.blackW * 0.95, 20);
    const color = this.badgeColor(cue.hand);
    badge.bg.clear();
    badge.bg.circle(0, 0, d / 2).fill(hexToNum(color));
    badge.bg.circle(0, 0, d / 2).stroke({ width: 1.5, color: 0xffffff, alpha: 0.9 });
    badge.text.text = String(cue.finger);
    badge.text.style.fontSize = Math.max(8, d * 0.62);
    badge.text.style.fill = textColorOn(color);
    badge.box.visible = true;
  }

  /** Computer-keyboard letter at the top of the key (light badge, dark letter). */
  private updateComputerBadge(midi: number) {
    const badge = this.computerBadges.get(midi);
    if (!badge) return;
    const label = this.opts.computerLabels?.get(midi) ?? "";
    this.wake();
    if (!label) {
      badge.box.visible = false;
      return;
    }
    const white = isWhite(midi);
    const bw = white ? this.whiteW : this.blackW;
    const h = white ? this.whiteH : this.blackH;
    const d = Math.max(8, Math.min(bw * 0.72, h * 0.3, 22));
    badge.bg.clear();
    badge.bg.roundRect(-d / 2, -d / 2, d, d, d * 0.28).fill(white ? 0xffffff : 0xf3f4f6);
    badge.bg
      .roundRect(-d / 2, -d / 2, d, d, d * 0.28)
      .stroke({ width: 1, color: 0x111827, alpha: white ? 0.55 : 0.9 });
    badge.text.text = label;
    badge.text.style.fontSize = Math.max(7, d * 0.7);
    badge.text.style.fill = 0x111827;
    badge.box.x = bw / 2;
    badge.box.y = d / 2 + (white ? 4 : 3);
    badge.box.visible = true;
  }

  private noteLabel(midi: number): string {
    const mode = this.opts.noteLabelMode ?? "none";
    if (mode === "none") return "";
    const white = isWhite(midi);
    if (mode === "c_only") {
      // Show full pitch (e.g. "C4") only for C notes
      return midi % 12 === 0 ? midiToPitch(midi, this.opts.useFlats) : "";
    }
    if (mode === "white" && !white) return "";
    if (mode === "black" && white) return "";
    // "white", "black", "all": show note name class only (no octave)
    return midiToNoteName(midi, this.opts.useFlats);
  }

  // ── Public API ────────────────────────────────────────────────────────────

  noteOn(note: NoteEvent, source: "playback" | "input") {
    const state = this.keyStates.get(note.midi);
    if (!state) return;
    if (source === "playback") {
      state.playbackActive = true;
      state.hand = note.hand === "unknown" ? null : (note.hand as "left" | "right");
      state.finger = note.finger;
    } else {
      state.inputActive = true;
    }
    this.redrawKey(note.midi);
  }

  noteOff(note: NoteEvent, source: "playback" | "input") {
    const state = this.keyStates.get(note.midi);
    if (!state) return;
    if (source === "playback") {
      state.playbackActive = false;
      if (!state.inputActive) {
        state.hand = null;
        state.finger = null;
      }
    } else {
      state.inputActive = false;
    }
    this.redrawKey(note.midi);
  }

  inputNoteOn(midi: number) {
    const state = this.keyStates.get(midi);
    if (!state) return;
    state.inputActive = true;
    this.redrawKey(midi);
  }

  inputNoteOff(midi: number) {
    const state = this.keyStates.get(midi);
    if (!state) return;
    state.inputActive = false;
    this.redrawKey(midi);
  }

  reset() {
    this.wake();
    for (const [midi] of this.keys) {
      const state = this.keyStates.get(midi);
      if (state) {
        state.playbackActive = false;
        state.inputActive = false;
        state.hand = null;
        state.finger = null;
        state.hovered = false;
      }
      this.redrawKey(midi);
    }
  }

  setOptions(opts: Partial<PianoKeyboardOptions>) {
    this.wake();
    const needsFullRebuild =
      ("pianoTheme" in opts && opts.pianoTheme !== this.opts.pianoTheme) ||
      ("noteLabelMode" in opts && opts.noteLabelMode !== this.opts.noteLabelMode) ||
      ("useFlats" in opts && opts.useFlats !== this.opts.useFlats);

    Object.assign(this.opts, opts);

    if (needsFullRebuild) {
      // Full key rebuild - clears gradient cache, recomputes layout, redraws all keys
      this.resize(this.opts.width, this.opts.height);
      return;
    }

    // Light update: refresh note labels in place
    for (const [midi, label] of this.keyLabels) {
      const text = this.noteLabel(midi);
      label.text = text;
      label.visible = text.length > 0;
    }
    // Redraw any currently-active keys so color changes take effect immediately
    if ("customColors" in opts || "showHandColors" in opts || "pitchPalette" in opts) {
      for (const [midi, state] of this.keyStates) {
        if (state.playbackActive || state.inputActive) this.redrawKey(midi);
      }
    }
    if ("computerLabels" in opts) {
      for (const midi of this.computerBadges.keys()) this.updateComputerBadge(midi);
    }
    if ("stickers" in opts) this.updateStickers();
    // Finger badges follow the fingering toggle and the hand colours
    if ("showFingering" in opts || "customColors" in opts || "showHandColors" in opts) {
      for (const midi of this.fingerBadges.keys()) this.updateBadge(midi);
    }
  }

  resize(width: number, height: number) {
    this.wake();
    if (!this._initialized) return;
    this.opts.width = width;
    this.opts.height = height;
    this.app.renderer.resize(width, height);

    // Destroy cached gradients so they get rebuilt at new dimensions
    for (const g of this.gradCache.values()) g.destroy();
    this.gradCache.clear();

    this.keyX.clear();
    this.keys.clear();
    this.keyContainers.clear();
    this.keyLabels.clear();
    this.computerBadges.clear();
    this.fingerBadges.clear();
    this.stickers.clear();
    this.keyStates.clear();
    this.app.stage.removeChildren();
    this.computeLayout();
    this.drawKeys();
  }

  destroy() {
    window.removeEventListener("pointerup", this.onWindowPointerUp);
    if (this._initialized) {
      for (const g of this.gradCache.values()) g.destroy();
      this.gradCache.clear();
      this.app.destroy(false, { children: true });
    }
  }
}
