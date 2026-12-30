/** Outline colour for the +points popups: keeps every sticker colour at 3:1 or more. */
const LIGHT_OUTLINE_MIN = 3;
function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const POP_LIGHT_OUTLINE = "#fffdf5";
export const POP_DARK_OUTLINE = "#0a0a0e";
/** Outline that keeps the sticker-coloured text at 3:1 or more. */
export function popOutline(color: string): string {
  return contrastRatio(color, POP_LIGHT_OUTLINE) >= LIGHT_OUTLINE_MIN
    ? POP_LIGHT_OUTLINE
    : POP_DARK_OUTLINE;
}
