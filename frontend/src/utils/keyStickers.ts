/**
 * Note stickers for the on-screen keys, matching the coloured stickers on
 * Pascal's Yamaha PSS-A50 (Amazon B08337LTJ7, multicolour set).
 *
 * Colours sampled with PIL from the product sheet photo
 * /workspace/guides/piano-autocollants-pss-a50/images/stickers-5.jpg: median of
 * the most saturated half of the pixels of each big letter.
 *   C red #d30815, D purple #8e5393, E orange #df8216, F green #17ed1b,
 *   G blue #0503de, A turquoise #18f3f0, B dark green #099545.
 * Black-key stickers of the real set are black with white text.
 *
 * Pascal (Dec 29, 2026): "les gros caractères seulement" - the big letter only,
 * no solfège, no octave number. Same in French and English.
 */
export const STICKER_COLORS: Record<string, string> = {
  C: "#d30815",
  D: "#8e5393",
  E: "#df8216",
  F: "#17ed1b",
  G: "#0503de",
  A: "#18f3f0",
  B: "#099545",
};

const WHITE_LETTER: Record<number, string> = {
  0: "C",
  2: "D",
  4: "E",
  5: "F",
  7: "G",
  9: "A",
  11: "B",
};
const BLACK_SHARP: Record<number, string> = { 1: "C#", 3: "D#", 6: "F#", 8: "G#", 10: "A#" };

/**
 * Thin outline around a white-key letter: a darker shade of the same hue
 * (colour x 0.38), so the sampled colours stay exact but A, F, E and B read
 * clearly on the white sticker.
 */
export function stickerOutline(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(c * 0.38)
      .toString(16)
      .padStart(2, "0")
  );
  return "#" + ch.join("");
}

export interface KeySticker {
  /** Big letter shown: "C".."B" on white keys, "C#".."A#" on black keys */
  label: string;
  white: boolean;
  /** Letter colour on white keys; pitch-class colour is kept for reference on black keys */
  color: string;
  /** Text colour actually drawn */
  textColor: string;
  /** Sticker background actually drawn */
  background: string;
}

export function keySticker(midi: number): KeySticker {
  const pc = ((midi % 12) + 12) % 12;
  const white = pc in WHITE_LETTER;
  const label = white ? WHITE_LETTER[pc] : BLACK_SHARP[pc];
  const letter = label[0];
  const color = STICKER_COLORS[letter];
  return white
    ? { label, white, color, textColor: color, background: "#ffffff" }
    : { label, white, color, textColor: "#ffffff", background: "#1c1c1c" };
}
