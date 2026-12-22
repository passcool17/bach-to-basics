/**
 * Built-in beginner songs, in the order Pascal set:
 * 1. Eternia (Masters of the Universe theme), easy arrangement transcribed from
 *    The Green Notes "Masters of the Universe Movie Theme Song - EASY Piano Tutorial".
 * 2. Auld Lang Syne, easy arrangement transcribed from
 *    PHianonize "Auld Lang Syne | EASY Piano Tutorial".
 */
import { useAppStore } from "../store/useAppStore";

export interface BuiltinSong {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  file: string;
  leftHand: string;
  rightHand: string;
}

export const BUILTIN_SONGS: BuiltinSong[] = [
  {
    id: "eternia",
    order: 1,
    title: "Eternia",
    subtitle: "Masters of the Universe theme · easy · left hand blue, right hand yellow",
    file: "songs/eternia.mid",
    // Same hand colours as Auld Lang Syne (Eternia has separate LH and RH tracks)
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "auld-lang-syne",
    order: 2,
    title: "Auld Lang Syne",
    subtitle: "Easy · left hand blue, right hand yellow",
    file: "songs/auld-lang-syne.mid",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
];

const KEY = "piano-hero-song";

function applyLook(song: BuiltinSong): void {
  const st = useAppStore.getState();
  st.updateSettings({
    colorTheme: "custom",
    customColors: { leftHand: song.leftHand, rightHand: song.rightHand, unknown: song.rightHand },
    showHandColors: true,
  });
  st.updateSettings({ layoutMode: "falling" });
  // The reference tutorials use a black background: start in dark mode unless the player chose a theme.
  try {
    if (!localStorage.getItem("b2b-theme")) st.updateSettings({ theme: "dark" });
  } catch {
    /* ignore */
  }
}

/** After a reload the app reopens the last song: if it is a built-in song, show its switcher and colours again. */
export function syncBuiltinFromDocument(): void {
  const doc = useAppStore.getState().document as { title?: string; fileName?: string } | null;
  if (!doc) return;
  const name = (doc.title ?? "") + " " + (doc.fileName ?? "");
  const song = BUILTIN_SONGS.find((s) => name.includes(s.title));
  if (!song) return;
  try {
    localStorage.setItem(KEY, song.id);
  } catch {
    /* ignore */
  }
  const c = useAppStore.getState().settings;
  if (
    c.colorTheme !== "custom" ||
    c.customColors.leftHand !== song.leftHand ||
    c.customColors.rightHand !== song.rightHand
  )
    applyLook(song);
  window.dispatchEvent(new Event("piano-hero-song"));
}

export function currentBuiltinSong(): BuiltinSong | null {
  try {
    const id = localStorage.getItem(KEY);
    return BUILTIN_SONGS.find((s) => s.id === id) ?? null;
  } catch {
    return null;
  }
}

export async function openBuiltinSong(song: BuiltinSong): Promise<void> {
  const base = import.meta.env.BASE_URL || "/";
  const res = await fetch(base + song.file);
  if (!res.ok) throw new Error("HTTP " + res.status);
  const blob = await res.blob();
  const st = useAppStore.getState();
  st.setAppMode("practice");
  await st.loadMidiFile(new File([blob], song.title + ".mid", { type: "audio/midi" }));
  applyLook(song);
  try {
    localStorage.setItem(KEY, song.id);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event("piano-hero-song"));
}
