import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { syncEngine } from "../engine/SyncEngine";
import {
  HeldComputerKeys,
  normalizeOctaveShift,
  octaveShiftForHotkey,
  shouldIgnoreKeyDown,
} from "../utils/computerKeyboard";

/** A modal, the settings drawer (kept mounted but inert when closed) or the song menu is open. */
export function isOverlayOpen(): boolean {
  if (!useAppStore.getState().document) return true; // Home song picker
  for (const el of document.querySelectorAll('[aria-modal="true"], [role="menu"]')) {
    if (el.closest("[inert]")) continue;
    const r = (el as HTMLElement).getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return true;
  }
  return false;
}

/**
 * Computer keyboard piano input (Settings option, off by default).
 * Key presses go through syncEngine.playMidi / stopMidi, the same path as the
 * on-screen keys: sound (432 Hz tuning), key highlight, hero score and wait mode.
 */
export function useComputerKeyboard() {
  useEffect(() => {
    let keyTimeStamp: number | undefined;
    const held = new HeldComputerKeys({
      press: (midi) => void syncEngine.playMidi(midi, 90, { timeStamp: keyTimeStamp }),
      release: (midi) => syncEngine.stopMidi(midi),
    });

    const onKeyDown = (e: KeyboardEvent) => {
      const st = useAppStore.getState();
      const enabled = st.settings.computerKeyboard;
      if (!enabled) return;
      const shift = normalizeOctaveShift(st.settings.computerKeyboardOctave);
      const wanted = octaveShiftForHotkey(e.code);
      if (wanted !== null) {
        // Octave hotkeys use the same guards (repeat, modifiers, typing, overlays)
        if (
          shouldIgnoreKeyDown(e, {
            enabled,
            practice: st.appMode === "practice",
            overlayOpen: isOverlayOpen(),
          })
        )
          return;
        e.preventDefault();
        if (wanted !== shift) {
          held.releaseAll(); // no stuck note after the layout moves
          st.updateSettings({ computerKeyboardOctave: wanted });
        }
        return;
      }
      if (
        shouldIgnoreKeyDown(e, {
          enabled,
          practice: st.appMode === "practice",
          overlayOpen: isOverlayOpen(),
        })
      )
        return;
      keyTimeStamp = e.timeStamp;
      const played = held.down(e.code, shift);
      keyTimeStamp = undefined;
      if (played !== null) e.preventDefault();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      // Always release, even if the option was turned off while the key was down
      held.up(e.code);
    };
    const releaseAll = () => {
      held.releaseAll();
    };
    const onVisibility = () => {
      if (document.hidden) held.releaseAll();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseAll);
    document.addEventListener("visibilitychange", onVisibility);

    let prev = useAppStore.getState().settings;
    const unsub = useAppStore.subscribe((s) => {
      const next = s.settings;
      if (
        (prev.computerKeyboard && !next.computerKeyboard) ||
        normalizeOctaveShift(prev.computerKeyboardOctave) !==
          normalizeOctaveShift(next.computerKeyboardOctave)
      )
        held.releaseAll();
      prev = next;
    });

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseAll);
      document.removeEventListener("visibilitychange", onVisibility);
      unsub();
      held.releaseAll();
    };
  }, []);
}
