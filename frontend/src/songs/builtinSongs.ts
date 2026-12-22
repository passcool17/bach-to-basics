/**
 * Built-in beginner songs, in the order Pascal set:
 * 1. Eternia (Masters of the Universe theme), easy arrangement transcribed from
 *    The Green Notes "Masters of the Universe Movie Theme Song - EASY Piano Tutorial".
 * 2. Auld Lang Syne, easy arrangement transcribed from
 *    PHianonize "Auld Lang Syne | EASY Piano Tutorial".
 */
import { useAppStore } from "../store/useAppStore";

export type Difficulty = "very-easy" | "easy" | "intermediate";

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  "very-easy": "Very easy",
  easy: "Easy",
  intermediate: "Intermediate",
};

export interface BuiltinSong {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  file: string;
  leftHand: string;
  rightHand: string;
  /** Beginner difficulty level, shown as a pill on the song card and in the song menu */
  difficulty: Difficulty;
  /** Composer shown on the song card */
  composer?: string;
  sheet?: string;
}

export const BUILTIN_SONGS: BuiltinSong[] = [
  // Ordered by difficulty (Pascal's GO, Dec 22, 2026): Eternia and Auld Lang Syne stay #1 and #2,
  // then very easy (3-7), easy (8-14), intermediate (15-20).
  {
    id: "eternia",
    order: 1,
    difficulty: "very-easy",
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
    difficulty: "very-easy",
    title: "Auld Lang Syne",
    subtitle: "Easy · left hand blue, right hand yellow",
    file: "songs/auld-lang-syne.mid",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
    sheet: "songs/auld-lang-syne.musicxml",
  },
  {
    id: "au-clair-de-la-lune",
    order: 3,
    difficulty: "very-easy",
    title: "Au clair de la lune",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/au-clair-de-la-lune.mid",
    sheet: "songs/au-clair-de-la-lune.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "frere-jacques",
    order: 4,
    difficulty: "very-easy",
    title: "Frère Jacques",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/frere-jacques.mid",
    sheet: "songs/frere-jacques.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "twinkle-twinkle-little-star",
    order: 5,
    difficulty: "very-easy",
    title: "Twinkle, Twinkle, Little Star",
    composer: "W. A. Mozart",
    subtitle: "W. A. Mozart · easy · left hand blue, right hand yellow",
    file: "songs/twinkle-twinkle-little-star.mid",
    sheet: "songs/twinkle-twinkle-little-star.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "happy-birthday",
    order: 6,
    difficulty: "very-easy",
    title: "Happy Birthday",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/happy-birthday.mid",
    sheet: "songs/happy-birthday.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "ode-to-joy",
    order: 7,
    difficulty: "very-easy",
    title: "Ode to Joy",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/ode-to-joy.mid",
    sheet: "songs/ode-to-joy.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "jingle-bells",
    order: 8,
    difficulty: "easy",
    title: "Jingle Bells",
    composer: "James Lord Pierpont",
    subtitle: "James Lord Pierpont · easy · left hand blue, right hand yellow",
    file: "songs/jingle-bells.mid",
    sheet: "songs/jingle-bells.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "brahms-lullaby",
    order: 9,
    difficulty: "easy",
    title: "Brahms' Lullaby",
    composer: "Johannes Brahms",
    subtitle: "Johannes Brahms · easy · left hand blue, right hand yellow",
    file: "songs/brahms-lullaby.mid",
    sheet: "songs/brahms-lullaby.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "silent-night",
    order: 10,
    difficulty: "easy",
    title: "Silent Night",
    composer: "Franz Gruber",
    subtitle: "Franz Gruber · easy · left hand blue, right hand yellow",
    file: "songs/silent-night.mid",
    sheet: "songs/silent-night.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "amazing-grace",
    order: 11,
    difficulty: "easy",
    title: "Amazing Grace",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/amazing-grace.mid",
    sheet: "songs/amazing-grace.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "greensleeves",
    order: 12,
    difficulty: "easy",
    title: "Greensleeves",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/greensleeves.mid",
    sheet: "songs/greensleeves.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "gymnopedie-no-1",
    order: 13,
    difficulty: "easy",
    title: "Gymnopédie No. 1",
    composer: "Erik Satie",
    subtitle: "Erik Satie · easy · left hand blue, right hand yellow",
    file: "songs/gymnopedie-no-1.mid",
    sheet: "songs/gymnopedie-no-1.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "fur-elise",
    order: 14,
    difficulty: "easy",
    title: "Für Elise",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/fur-elise.mid",
    sheet: "songs/fur-elise.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "canon-in-d",
    order: 15,
    difficulty: "intermediate",
    title: "Canon in D",
    composer: "Johann Pachelbel",
    subtitle: "Johann Pachelbel · easy · left hand blue, right hand yellow",
    file: "songs/canon-in-d.mid",
    sheet: "songs/canon-in-d.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "van-gogh",
    order: 16,
    difficulty: "intermediate",
    title: "Van Gogh",
    composer: "Virginio Aiello",
    subtitle: "Virginio Aiello · easy · left hand blue, right hand yellow",
    file: "songs/van-gogh.mid",
    sheet: "songs/van-gogh.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "minuet-in-g-major",
    order: 17,
    difficulty: "intermediate",
    title: "Minuet in G Major",
    composer: "J. S. Bach",
    subtitle: "J. S. Bach · easy · left hand blue, right hand yellow",
    file: "songs/minuet-in-g-major.mid",
    sheet: "songs/minuet-in-g-major.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "je-te-laisserai-des-mots",
    order: 18,
    difficulty: "intermediate",
    title: "Je te laisserai des mots",
    composer: "Patrick Watson",
    subtitle: "Patrick Watson · easy · left hand blue, right hand yellow",
    file: "songs/je-te-laisserai-des-mots.mid",
    sheet: "songs/je-te-laisserai-des-mots.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "clair-de-lune",
    order: 19,
    difficulty: "intermediate",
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
    order: 20,
    difficulty: "intermediate",
    title: "Moonlight Sonata",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/moonlight-sonata.mid",
    sheet: "songs/moonlight-sonata.musicxml",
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
