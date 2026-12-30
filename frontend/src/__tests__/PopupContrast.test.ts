import { describe, expect, it } from "vitest";
import {
  contrastRatio,
  popOutline,
  POP_DARK_OUTLINE,
  POP_LIGHT_OUTLINE,
} from "../utils/popContrast";
import { STICKER_COLORS } from "../utils/keyStickers";

describe("+points popup contrast (QA P2 legibility)", () => {
  for (const [letter, color] of Object.entries(STICKER_COLORS)) {
    it("sticker " + letter + " " + color + " reaches 3:1 against its outline", () => {
      const outline = popOutline(color);
      expect([POP_DARK_OUTLINE, POP_LIGHT_OUTLINE]).toContain(outline);
      expect(contrastRatio(color, outline)).toBeGreaterThanOrEqual(3);
    });
  }
  it("white text on black keys keeps the dark outline", () => {
    expect(popOutline("#ffffff")).toBe(POP_DARK_OUTLINE);
    expect(contrastRatio("#ffffff", POP_DARK_OUTLINE)).toBeGreaterThanOrEqual(3);
  });
  it("the old dark outline failed for G blue", () => {
    expect(contrastRatio("#0503de", POP_DARK_OUTLINE)).toBeLessThan(3);
  });
});
