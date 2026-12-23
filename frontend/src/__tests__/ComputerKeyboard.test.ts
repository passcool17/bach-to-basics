import { describe, it, expect } from "vitest";
import {
  HeldComputerKeys,
  computerKeyLabels,
  computerKeyToMidi,
  isTypingTarget,
  normalizeOctaveShift,
  octaveShiftForHotkey,
  shouldIgnoreKeyDown,
} from "../utils/computerKeyboard";
import { mergeStoredSettings as mergeP } from "../store/persistence";
import { DEFAULT_SETTINGS } from "../store/useAppStore";

const guard = { enabled: true, practice: true, overlayOpen: false };

describe("computer keyboard mapping", () => {
  it("maps the lower octave Z-M / S D G H J from C3 at shift 0", () => {
    const lower: Record<string, number> = {
      KeyZ: 48,
      KeyS: 49,
      KeyX: 50,
      KeyD: 51,
      KeyC: 52,
      KeyV: 53,
      KeyG: 54,
      KeyB: 55,
      KeyH: 56,
      KeyN: 57,
      KeyJ: 58,
      KeyM: 59,
    };
    for (const [code, midi] of Object.entries(lower)) expect(computerKeyToMidi(code, 0)).toBe(midi);
  });

  it("maps the upper octave Q-I / 2 3 5 6 7 from C4 at shift 0, I = C5", () => {
    const upper: Record<string, number> = {
      KeyQ: 60,
      Digit2: 61,
      KeyW: 62,
      Digit3: 63,
      KeyE: 64,
      KeyR: 65,
      Digit5: 66,
      KeyT: 67,
      Digit6: 68,
      KeyY: 69,
      Digit7: 70,
      KeyU: 71,
      KeyI: 72,
    };
    for (const [code, midi] of Object.entries(upper)) expect(computerKeyToMidi(code, 0)).toBe(midi);
  });

  it("shift -1 moves everything down one octave (C2-C4, Z = C2)", () => {
    expect(computerKeyToMidi("KeyZ", -1)).toBe(36);
    expect(computerKeyToMidi("KeyM", -1)).toBe(47);
    expect(computerKeyToMidi("KeyQ", -1)).toBe(48);
    expect(computerKeyToMidi("KeyI", -1)).toBe(60);
  });

  it("shifts -1 and 0 together cover the whole C2-C5 range (36-72), nothing outside", () => {
    const all = new Set<number>();
    const codes = [
      "KeyZ",
      "KeyS",
      "KeyX",
      "KeyD",
      "KeyC",
      "KeyV",
      "KeyG",
      "KeyB",
      "KeyH",
      "KeyN",
      "KeyJ",
      "KeyM",
      "KeyQ",
      "Digit2",
      "KeyW",
      "Digit3",
      "KeyE",
      "KeyR",
      "Digit5",
      "KeyT",
      "Digit6",
      "KeyY",
      "Digit7",
      "KeyU",
      "KeyI",
    ];
    for (const s of [-1, 0] as const) for (const c of codes) all.add(computerKeyToMidi(c, s)!);
    expect(Math.min(...all)).toBe(36);
    expect(Math.max(...all)).toBe(72);
    expect(all.size).toBe(37);
  });

  it("unmapped keys (Space, arrows left/right, letters) return null", () => {
    for (const c of ["Space", "ArrowLeft", "ArrowRight", "KeyA", "KeyP", "Digit1", "Enter"])
      expect(computerKeyToMidi(c, 0)).toBeNull();
  });

  it("octave hotkeys: - and down = -1, = and up = 0", () => {
    expect(octaveShiftForHotkey("Minus")).toBe(-1);
    expect(octaveShiftForHotkey("ArrowDown")).toBe(-1);
    expect(octaveShiftForHotkey("Equal")).toBe(0);
    expect(octaveShiftForHotkey("ArrowUp")).toBe(0);
    expect(octaveShiftForHotkey("ArrowLeft")).toBeNull();
  });

  it("normalizes the stored octave shift to -1 or 0", () => {
    expect(normalizeOctaveShift(-1)).toBe(-1);
    expect(normalizeOctaveShift(0)).toBe(0);
    expect(normalizeOctaveShift(3)).toBe(0);
    expect(normalizeOctaveShift(undefined)).toBe(0);
  });
});

describe("computer keyboard guards", () => {
  it("accepts a normal key press when enabled in practice", () => {
    expect(shouldIgnoreKeyDown({ code: "KeyQ" }, guard)).toBe(false);
  });
  it("ignores when the option is off, outside practice, or an overlay is open", () => {
    expect(shouldIgnoreKeyDown({ code: "KeyQ" }, { ...guard, enabled: false })).toBe(true);
    expect(shouldIgnoreKeyDown({ code: "KeyQ" }, { ...guard, practice: false })).toBe(true);
    expect(shouldIgnoreKeyDown({ code: "KeyQ" }, { ...guard, overlayOpen: true })).toBe(true);
  });
  it("ignores auto-repeat and modifier combos", () => {
    expect(shouldIgnoreKeyDown({ code: "KeyQ", repeat: true }, guard)).toBe(true);
    expect(shouldIgnoreKeyDown({ code: "KeyQ", ctrlKey: true }, guard)).toBe(true);
    expect(shouldIgnoreKeyDown({ code: "KeyQ", metaKey: true }, guard)).toBe(true);
    expect(shouldIgnoreKeyDown({ code: "KeyQ", altKey: true }, guard)).toBe(true);
  });
  it("ignores typing in inputs, selects, textareas and contentEditable", () => {
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "SELECT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "DIV", isContentEditable: true })).toBe(true);
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    expect(shouldIgnoreKeyDown({ code: "KeyZ", target: { tagName: "INPUT" } }, guard)).toBe(true);
  });
});

describe("held keys and stuck-note release", () => {
  const mk = () => {
    const log: string[] = [];
    const held = new HeldComputerKeys({
      press: (m) => log.push("on " + m),
      release: (m) => log.push("off " + m),
    });
    return { log, held };
  };

  it("keydown plays and keyup releases the exact note", () => {
    const { log, held } = mk();
    expect(held.down("KeyQ", 0)).toBe(60);
    expect(held.up("KeyQ")).toBe(60);
    expect(log).toEqual(["on 60", "off 60"]);
  });

  it("keyup releases the note the key started even after the octave changed", () => {
    const { log, held } = mk();
    held.down("KeyQ", 0); // 60
    held.releaseAll(); // octave change releases everything held
    expect(held.up("KeyQ")).toBeNull();
    held.down("KeyQ", -1); // 48
    held.up("KeyQ");
    expect(log).toEqual(["on 60", "off 60", "on 48", "off 48"]);
  });

  it("releaseAll (blur / hidden / toggle off) releases every held note once", () => {
    const { log, held } = mk();
    held.down("KeyZ", 0);
    held.down("KeyQ", 0);
    held.down("KeyE", 0);
    expect(held.releaseAll().sort()).toEqual([48, 60, 64]);
    expect(held.size).toBe(0);
    expect(held.releaseAll()).toEqual([]);
    expect(log.filter((l) => l.startsWith("off")).length).toBe(3);
  });

  it("a repeated keydown of a held key does not retrigger; unmapped keys do nothing", () => {
    const { log, held } = mk();
    held.down("KeyZ", 0);
    expect(held.down("KeyZ", 0)).toBeNull();
    expect(held.down("Space", 0)).toBeNull();
    expect(log).toEqual(["on 48"]);
  });
});

describe("computer key labels", () => {
  it("labels every mapped key at shift 0 (C3-C5)", () => {
    const l = computerKeyLabels(0);
    expect(l.size).toBe(25);
    expect(l.get(48)).toBe("Z");
    expect(l.get(49)).toBe("S");
    expect(l.get(60)).toBe("Q");
    expect(l.get(61)).toBe("2");
    expect(l.get(72)).toBe("I");
    expect(l.has(36)).toBe(false);
  });
  it("labels move down one octave at shift -1 (C2-C4)", () => {
    const l = computerKeyLabels(-1);
    expect(l.get(36)).toBe("Z");
    expect(l.get(48)).toBe("Q");
    expect(l.get(60)).toBe("I");
    expect(l.has(72)).toBe(false);
  });
});

describe("computer keyboard settings", () => {
  it("defaults: off, octave shift 0", () => {
    expect(DEFAULT_SETTINGS.computerKeyboard).toBe(false);
    expect(DEFAULT_SETTINGS.computerKeyboardOctave).toBe(0);
  });
  it("stored values are restored", () => {
    const m = mergeP({ computerKeyboard: true, computerKeyboardOctave: -1 }, DEFAULT_SETTINGS);
    expect(m.computerKeyboard).toBe(true);
    expect(m.computerKeyboardOctave).toBe(-1);
  });
});
