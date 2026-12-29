import { describe, expect, it } from "vitest";
import { keySticker, STICKER_COLORS } from "../utils/keyStickers";

const LETTER: Record<number, string> = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
const SHARP: Record<number, string> = { 1: "C#", 3: "D#", 6: "F#", 8: "G#", 10: "A#" };

describe("key stickers", () => {
  it("shows the big letter only on all 37 keys C2-C5, with the sampled colour", () => {
    for (let midi = 36; midi <= 72; midi++) {
      const s = keySticker(midi);
      const pc = midi % 12;
      if (pc in LETTER) {
        expect(s.label).toBe(LETTER[pc]);
        expect(s.textColor).toBe(STICKER_COLORS[LETTER[pc]]);
      } else {
        expect(s.label).toBe(SHARP[pc]);
        expect(s.textColor).toBe("#ffffff");
      }
      expect(s.label).not.toMatch(/Do|Ré|Mi|Fa|Sol|La|Si|\d/);
    }
  });

  it("uses the colours sampled from the product sheet", () => {
    expect(STICKER_COLORS).toEqual({
      C: "#d30815",
      D: "#8e5393",
      E: "#df8216",
      F: "#17ed1b",
      G: "#0503de",
      A: "#18f3f0",
      B: "#099545",
    });
  });
});
