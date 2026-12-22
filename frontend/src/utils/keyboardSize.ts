/**
 * Keyboard height from its width, with real-piano proportions: a white key is
 * about 6.4x as long as it is wide (52 white keys across). Capped at 160 px
 * (laptop size) and never below 96 px, so a narrow screen (iPad portrait)
 * doesn't get tall, thin keys.
 */
export function keyboardHeightFor(width: number): number {
  return Math.round(Math.min(160, Math.max(96, (width / 52) * 6.4)));
}

/**
 * Sheet-only view on a short landscape screen (phone / small tablet held
 * sideways, height <= 500 px): a more compact keyboard, so more of the staff
 * is readable above the keys. Other views and taller screens keep the normal size.
 */
export function keyboardHeightForView(
  width: number,
  viewportHeight: number,
  layoutMode: string
): number {
  const h = keyboardHeightFor(width);
  // Also on tablet landscape (Galaxy Tab A11+, up to ~800 px tall): a shorter
  // keyboard leaves room for a whole grand-staff system above the keys.
  if (layoutMode === "sheet" && viewportHeight <= 860 && width > viewportHeight) {
    return Math.max(56, Math.round(h * 0.5));
  }
  return h;
}
