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
  /** Composer shown on the song card */
  composer?: string;
  sheet?: string;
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
    sheet: "songs/eternia.musicxml",
  },
  {
    id: "auld-lang-syne",
    order: 2,
    title: "Auld Lang Syne",
    subtitle: "Easy · left hand blue, right hand yellow",
    file: "songs/auld-lang-syne.mid",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
    sheet: "songs/auld-lang-syne.musicxml",
  },
  // 3-12: the 10 pieces of the Clavier video "10 beautiful piano pieces"
  // (https://youtu.be/dg1lmBe0S-M), simplified beginner arrangements written for 37 keys.
  {
    id: "comptine-dun-autre-ete",
    order: 3,
    title: "Comptine d'un autre été",
    composer: "Yann Tiersen",
    subtitle: "Yann Tiersen · easy · left hand blue, right hand yellow",
    file: "songs/comptine-dun-autre-ete.mid",
    sheet: "songs/comptine-dun-autre-ete.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "ode-to-joy",
    order: 4,
    title: "Ode to Joy",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/ode-to-joy.mid",
    sheet: "songs/ode-to-joy.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "pain",
    order: 5,
    title: "Pain.",
    composer: "Clavier",
    subtitle: "Clavier · easy · left hand blue, right hand yellow",
    file: "songs/pain.mid",
    sheet: "songs/pain.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "gymnopedie-no-1",
    order: 6,
    title: "Gymnopédie No. 1",
    composer: "Erik Satie",
    subtitle: "Erik Satie · easy · left hand blue, right hand yellow",
    file: "songs/gymnopedie-no-1.mid",
    sheet: "songs/gymnopedie-no-1.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "hijo-de-la-luna",
    order: 7,
    title: "Hijo de la Luna",
    composer: "Mecano",
    subtitle: "Mecano · easy · left hand blue, right hand yellow",
    file: "songs/hijo-de-la-luna.mid",
    sheet: "songs/hijo-de-la-luna.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "bach-prelude-c-bwv846",
    order: 8,
    title: "Prelude in C Major",
    composer: "J. S. Bach",
    subtitle: "J. S. Bach · easy · left hand blue, right hand yellow",
    file: "songs/bach-prelude-c-bwv846.mid",
    sheet: "songs/bach-prelude-c-bwv846.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "una-mattina",
    order: 9,
    title: "Una Mattina",
    composer: "Ludovico Einaudi",
    subtitle: "Ludovico Einaudi · easy · left hand blue, right hand yellow",
    file: "songs/una-mattina.mid",
    sheet: "songs/una-mattina.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "fur-elise",
    order: 10,
    title: "Für Elise",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/fur-elise.mid",
    sheet: "songs/fur-elise.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "je-te-laisserai-des-mots",
    order: 11,
    title: "Je te laisserai des mots",
    composer: "Patrick Watson",
    subtitle: "Patrick Watson · easy · left hand blue, right hand yellow",
    file: "songs/je-te-laisserai-des-mots.mid",
    sheet: "songs/je-te-laisserai-des-mots.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "van-gogh",
    order: 12,
    title: "Van Gogh",
    composer: "Virginio Aiello",
    subtitle: "Virginio Aiello · easy · left hand blue, right hand yellow",
    file: "songs/van-gogh.mid",
    sheet: "songs/van-gogh.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  // 13-17: 5 beginner public-domain classics added on Dec 22, 2026 (Pascal's GO).
  // Minuet, Clair de Lune and Moonlight Sonata come from Mutopia Project editions;
  // Canon in D (melody + ground bass) and Amazing Grace (melody + chords, in F) are beginner arrangements.
  {
    id: "canon-in-d",
    order: 13,
    title: "Canon in D",
    composer: "Johann Pachelbel",
    subtitle: "Johann Pachelbel · easy · left hand blue, right hand yellow",
    file: "songs/canon-in-d.mid",
    sheet: "songs/canon-in-d.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "minuet-in-g-major",
    order: 14,
    title: "Minuet in G Major",
    composer: "J. S. Bach",
    subtitle: "J. S. Bach · easy · left hand blue, right hand yellow",
    file: "songs/minuet-in-g-major.mid",
    sheet: "songs/minuet-in-g-major.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "clair-de-lune",
    order: 15,
    title: "Clair de Lune",
    composer: "Claude Debussy",
    subtitle: "Claude Debussy · easy · left hand blue, right hand yellow",
    file: "songs/clair-de-lune.mid",
    sheet: "songs/clair-de-lune.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "moonlight-sonata",
    order: 16,
    title: "Moonlight Sonata",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/moonlight-sonata.mid",
    sheet: "songs/moonlight-sonata.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "amazing-grace",
    order: 17,
    title: "Amazing Grace",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/amazing-grace.mid",
    sheet: "songs/amazing-grace.musicxml",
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
