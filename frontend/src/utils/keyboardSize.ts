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

/**
 * Phone held sideways (landscape, height <= 500 px), home and Notes views:
 * the keyboard is capped so it ends above the transport bar and the C2-C5
 * labels stay visible (at 915x412 it was 113 px and slid under the bar; 72 px still
 * left the bottom ~11 px under the bar, which hid the note stickers, so 56).
 */
export const SHORT_LANDSCAPE_KEYBOARD = 56;
export function capShortLandscapeKeyboard(
  height: number,
  viewportHeight: number,
  viewportWidth: number,
  layoutMode: string,
  fullscreen: boolean
): number {
  if (fullscreen || layoutMode === "sheet") return height;
  if (viewportHeight <= 500 && viewportWidth > viewportHeight)
    return Math.min(height, SHORT_LANDSCAPE_KEYBOARD);
  return height;
}

/**
 * Fit the keyboard into the space actually visible above the playback bar.
 * `visible` is the height of the keyboard's parent column (which ends at the bar)
 * minus the minimum heights of its other children. A fixed phone-landscape cap
 * could not follow the real viewport: with browser bars the S20 FE landscape
 * viewport is shorter than 412 px (e.g. 851x393), and the 56 px keyboard slid
 * under the bar. Returns `desired` when the space is unknown.
 */
export function fitKeyboardToVisible(desired: number, visible: number): number {
  if (!Number.isFinite(visible) || visible <= 0) return desired;
  return Math.min(desired, Math.floor(visible));
}

/** Height the keyboard may use inside its parent without going under the bar. */
export function visibleKeyboardSpace(container: HTMLElement): number {
  const parent = container.parentElement;
  if (!parent) return Infinity;
  let reserved = 0;
  for (const child of Array.from(parent.children)) {
    if (child === container) continue;
    const cs = getComputedStyle(child);
    if (cs.position === "absolute" || cs.position === "fixed" || cs.display === "none") continue;
    const min = parseFloat(cs.minHeight);
    if (Number.isFinite(min)) reserved += min;
  }
  return parent.getBoundingClientRect().height - reserved;
}
