/**
 * Built-in beginner songs, in the order Pascal set:
 * 1. Eternia (Masters of the Universe theme), easy arrangement transcribed from
 *    The Green Notes "Masters of the Universe Movie Theme Song - EASY Piano Tutorial".
 * 2. Auld Lang Syne, easy arrangement transcribed from
 *    PHianonize "Auld Lang Syne | EASY Piano Tutorial".
 * 14. He's a Pirate (Pirates of the Caribbean theme) and 15. The NeverEnding Story:
 *    short beginner arrangements written by hand for the 37 keys (C2-C5).
 */
import { useAppStore } from "../store/useAppStore";
import { localizedSongTitle, registerLeveledTitle, titleWithLevel } from "./songTitles";

export type Difficulty = "very-easy" | "easy" | "intermediate";

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  "very-easy": "Very Easy",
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
  /** Level shown after the title; the suffix is translated into the current language */
  titleLevel?: Difficulty;
  /** Composer shown on the song card */
  composer?: string;
  sheet?: string;
  /** Arranger of the piano sheet this game version is based on */
  arranger?: string;
  /** Listening reference only; the arrangement is hand-written */
  reference?: string;
}

export const BUILTIN_SONGS: BuiltinSong[] = [
  // Ordered by difficulty: Eternia and Auld Lang Syne stay #1 and #2, then
  // very easy (3-13), easy (14-26), intermediate (27-37).
  {
    id: "eternia",
    order: 1,
    difficulty: "very-easy",
    title: "Eternia",
    composer: "PassCool",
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
    composer: "Traditional",
    subtitle: "Easy · left hand blue, right hand yellow",
    file: "songs/auld-lang-syne.mid",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
    sheet: "songs/auld-lang-syne.musicxml",
  },
  {
    id: "mary-had-a-little-lamb",
    order: 3,
    difficulty: "very-easy",
    title: "Mary Had a Little Lamb",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/mary-had-a-little-lamb.mid",
    sheet: "songs/mary-had-a-little-lamb.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "au-clair-de-la-lune",
    order: 4,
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
    order: 5,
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
    order: 6,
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
    id: "row-row-row-your-boat",
    order: 7,
    difficulty: "very-easy",
    title: "Row, Row, Row Your Boat",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/row-row-row-your-boat.mid",
    sheet: "songs/row-row-row-your-boat.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "london-bridge",
    order: 8,
    difficulty: "very-easy",
    title: "London Bridge Is Falling Down",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/london-bridge.mid",
    sheet: "songs/london-bridge.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "ode-to-joy",
    order: 9,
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
    id: "happy-birthday",
    order: 10,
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
    id: "alouette",
    order: 11,
    difficulty: "very-easy",
    title: "Alouette, gentille alouette",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/alouette.mid",
    sheet: "songs/alouette.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "when-the-saints-go-marching-in",
    order: 12,
    difficulty: "very-easy",
    title: "When the Saints Go Marching In",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/when-the-saints-go-marching-in.mid",
    sheet: "songs/when-the-saints-go-marching-in.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "a-la-claire-fontaine",
    order: 13,
    difficulty: "very-easy",
    title: "À la claire fontaine",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/a-la-claire-fontaine.mid",
    sheet: "songs/a-la-claire-fontaine.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "hes-a-pirate-v2",
    order: 14,
    difficulty: "very-easy",
    title: "He's a Pirate",
    composer: "Klaus Badelt & Hans Zimmer",
    subtitle: "Klaus Badelt & Hans Zimmer · very easy · left hand blue, right hand yellow",
    file: "songs/hes-a-pirate-v2.mid",
    sheet: "songs/hes-a-pirate-v2.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "neverending-story-v2",
    order: 15,
    difficulty: "very-easy",
    title: "The NeverEnding Story",
    composer: "Limahl & Giorgio Moroder",
    subtitle: "Limahl & Giorgio Moroder · very easy · left hand blue, right hand yellow",
    file: "songs/neverending-story-v2.mid",
    sheet: "songs/neverending-story-v2.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "carol-of-the-bells",
    order: 16,
    difficulty: "very-easy",
    title: "Carol of the Bells",
    composer: "Mykola Leontovych",
    reference: "Reference: Rousseau, https://youtu.be/Z3bNAvaQihA",
    subtitle: "Mykola Leontovych · very easy · left hand blue, right hand yellow",
    file: "songs/carol-of-the-bells.mid",
    sheet: "songs/carol-of-the-bells.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "lotr-the-shire",
    order: 17,
    difficulty: "very-easy",
    title: "The Lord of the Rings — The Shire",
    composer: "Howard Shore",
    reference: "Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk",
    subtitle: "Howard Shore \u00b7 very easy \u00b7 left hand blue, right hand yellow",
    file: "songs/lotr-the-shire.mid",
    sheet: "songs/lotr-the-shire.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "hes-a-pirate-facile",
    order: 18,
    difficulty: "easy",
    title: "He's a Pirate",
    titleLevel: "easy",
    composer: "Klaus Badelt & Hans Zimmer",
    subtitle: "Klaus Badelt & Hans Zimmer · easy · left hand blue, right hand yellow",
    file: "songs/hes-a-pirate-facile.mid",
    sheet: "songs/hes-a-pirate-facile.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "neverending-story-facile",
    order: 19,
    difficulty: "easy",
    title: "The NeverEnding Story",
    titleLevel: "easy",
    composer: "Limahl & Giorgio Moroder",
    subtitle: "Limahl & Giorgio Moroder · easy · left hand blue, right hand yellow",
    file: "songs/neverending-story-facile.mid",
    sheet: "songs/neverending-story-facile.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "jingle-bells",
    order: 20,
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
    order: 21,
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
    order: 22,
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
    id: "we-wish-you-a-merry-christmas",
    order: 23,
    difficulty: "easy",
    title: "We Wish You a Merry Christmas",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/we-wish-you-a-merry-christmas.mid",
    sheet: "songs/we-wish-you-a-merry-christmas.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "o-come-all-ye-faithful",
    order: 24,
    difficulty: "easy",
    title: "O Come, All Ye Faithful (Adeste Fideles)",
    composer: "J. F. Wade",
    subtitle: "J. F. Wade · easy · left hand blue, right hand yellow",
    file: "songs/o-come-all-ye-faithful.mid",
    sheet: "songs/o-come-all-ye-faithful.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "amazing-grace",
    order: 25,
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
    id: "new-world-largo",
    order: 26,
    difficulty: "easy",
    title: "New World Symphony — Largo",
    composer: "Antonín Dvořák",
    subtitle: "Antonín Dvořák · easy · left hand blue, right hand yellow",
    file: "songs/new-world-largo.mid",
    sheet: "songs/new-world-largo.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "scarborough-fair",
    order: 27,
    difficulty: "easy",
    title: "Scarborough Fair",
    composer: "Traditional",
    subtitle: "Traditional · easy · left hand blue, right hand yellow",
    file: "songs/scarborough-fair.mid",
    sheet: "songs/scarborough-fair.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "greensleeves",
    order: 28,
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
    id: "swan-lake-theme",
    order: 29,
    difficulty: "easy",
    title: "Swan Lake — Theme",
    composer: "Tchaikovsky",
    subtitle: "Tchaikovsky · easy · left hand blue, right hand yellow",
    file: "songs/swan-lake-theme.mid",
    sheet: "songs/swan-lake-theme.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "morning-mood",
    order: 30,
    difficulty: "easy",
    title: "Morning Mood",
    composer: "Edvard Grieg",
    subtitle: "Edvard Grieg · easy · left hand blue, right hand yellow",
    file: "songs/morning-mood.mid",
    sheet: "songs/morning-mood.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "gymnopedie-no-1",
    order: 31,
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
    order: 32,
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
    id: "carol-of-the-bells-facile",
    order: 33,
    difficulty: "easy",
    title: "Carol of the Bells",
    titleLevel: "easy",
    composer: "Mykola Leontovych",
    reference: "Reference: Rousseau, https://youtu.be/Z3bNAvaQihA",
    subtitle: "Mykola Leontovych · easy · left hand blue, right hand yellow",
    file: "songs/carol-of-the-bells-facile.mid",
    sheet: "songs/carol-of-the-bells-facile.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "lotr-the-shire-facile",
    order: 34,
    difficulty: "easy",
    title: "The Lord of the Rings — The Shire",
    titleLevel: "easy",
    composer: "Howard Shore",
    reference: "Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk",
    subtitle: "Howard Shore \u00b7 easy \u00b7 left hand blue, right hand yellow",
    file: "songs/lotr-the-shire-facile.mid",
    sheet: "songs/lotr-the-shire-facile.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "hes-a-pirate-intermediaire",
    order: 35,
    difficulty: "intermediate",
    title: "He's a Pirate",
    titleLevel: "intermediate",
    composer: "Klaus Badelt & Hans Zimmer",
    subtitle: "Klaus Badelt & Hans Zimmer · intermediate · left hand blue, right hand yellow",
    file: "songs/hes-a-pirate-intermediaire.mid",
    sheet: "songs/hes-a-pirate-intermediaire.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "neverending-story-intermediaire",
    order: 36,
    difficulty: "intermediate",
    title: "The NeverEnding Story",
    titleLevel: "intermediate",
    composer: "Limahl & Giorgio Moroder",
    subtitle: "Limahl & Giorgio Moroder · intermediate · left hand blue, right hand yellow",
    file: "songs/neverending-story-intermediaire.mid",
    sheet: "songs/neverending-story-intermediaire.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "canon-in-d",
    order: 37,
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
    id: "ave-maria",
    order: 38,
    difficulty: "intermediate",
    title: "Ave Maria",
    composer: "Franz Schubert",
    subtitle: "Franz Schubert · easy · left hand blue, right hand yellow",
    file: "songs/ave-maria.mid",
    sheet: "songs/ave-maria.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "van-gogh",
    order: 39,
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
    order: 40,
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
    id: "air-on-the-g-string",
    order: 41,
    difficulty: "intermediate",
    title: "Air on the G String",
    composer: "J. S. Bach",
    subtitle: "J. S. Bach · easy · left hand blue, right hand yellow",
    file: "songs/air-on-the-g-string.mid",
    sheet: "songs/air-on-the-g-string.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "gnossienne-no-1",
    order: 42,
    difficulty: "intermediate",
    title: "Gnossienne No. 1",
    composer: "Erik Satie",
    subtitle: "Erik Satie · easy · left hand blue, right hand yellow",
    file: "songs/gnossienne-no-1.mid",
    sheet: "songs/gnossienne-no-1.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "je-te-laisserai-des-mots",
    order: 43,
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
    id: "chopin-prelude-e-minor",
    order: 44,
    difficulty: "intermediate",
    title: "Prelude in E Minor, Op. 28 No. 4",
    composer: "Frédéric Chopin",
    subtitle: "Frédéric Chopin · easy · left hand blue, right hand yellow",
    file: "songs/chopin-prelude-e-minor.mid",
    sheet: "songs/chopin-prelude-e-minor.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "spring-four-seasons",
    order: 45,
    difficulty: "intermediate",
    title: "Spring — Four Seasons",
    composer: "Antonio Vivaldi",
    subtitle: "Antonio Vivaldi · easy · left hand blue, right hand yellow",
    file: "songs/spring-four-seasons.mid",
    sheet: "songs/spring-four-seasons.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "clair-de-lune",
    order: 46,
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
    order: 47,
    difficulty: "intermediate",
    title: "Moonlight Sonata",
    composer: "Ludwig van Beethoven",
    subtitle: "Ludwig van Beethoven · easy · left hand blue, right hand yellow",
    file: "songs/moonlight-sonata.mid",
    sheet: "songs/moonlight-sonata.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "carol-of-the-bells-intermediaire",
    order: 48,
    difficulty: "intermediate",
    title: "Carol of the Bells",
    titleLevel: "intermediate",
    composer: "Mykola Leontovych",
    reference: "Reference: Rousseau, https://youtu.be/Z3bNAvaQihA",
    subtitle: "Mykola Leontovych · intermediate · left hand blue, right hand yellow",
    file: "songs/carol-of-the-bells-intermediaire.mid",
    sheet: "songs/carol-of-the-bells-intermediaire.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "lotr-the-shire-intermediaire",
    order: 49,
    difficulty: "intermediate",
    title: "The Lord of the Rings — The Shire",
    titleLevel: "intermediate",
    composer: "Howard Shore",
    reference: "Reference: Patrik Pietschmann, https://youtu.be/yuboWIBPDvk",
    subtitle: "Howard Shore \u00b7 intermediate \u00b7 left hand blue, right hand yellow",
    file: "songs/lotr-the-shire-intermediaire.mid",
    sheet: "songs/lotr-the-shire-intermediaire.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "eternia-piano-solo",
    order: 50,
    difficulty: "intermediate",
    title: "Eternia (piano solo)",
    composer: "Daniel Pemberton",
    arranger: "rmxmusicprojects",
    subtitle: "Daniel Pemberton · arr. rmxmusicprojects · intermediate · left hand blue, right hand yellow",
    file: "songs/eternia-piano-solo.mid",
    sheet: "songs/eternia-piano-solo.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
];

/**
 * 4 short warm-ups (1-2 min), shown only under the "Warm-ups" filter on Home, so the
 * 37 songs stay 37. Completing one counts toward the active profile's daily goal.
 */
export const WARMUP_SONGS: BuiltinSong[] = [
  {
    id: "warmup-c-major-scale",
    order: 1,
    difficulty: "very-easy",
    title: "C Major Scale (1 octave)",
    composer: "Warm-up",
    subtitle: "Warm-up · very easy · left hand blue, right hand yellow",
    file: "songs/warmup-c-major-scale.mid",
    sheet: "songs/warmup-c-major-scale.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "warmup-five-finger",
    order: 2,
    difficulty: "very-easy",
    title: "5-Finger Warm-up",
    composer: "Warm-up",
    subtitle: "Warm-up · very easy · left hand blue, right hand yellow",
    file: "songs/warmup-five-finger.mid",
    sheet: "songs/warmup-five-finger.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "warmup-basic-chords",
    order: 3,
    difficulty: "easy",
    title: "Basic Chords (C-F-G-C)",
    composer: "Warm-up",
    subtitle: "Warm-up · easy · left hand blue, right hand yellow",
    file: "songs/warmup-basic-chords.mid",
    sheet: "songs/warmup-basic-chords.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
  {
    id: "warmup-two-hands",
    order: 4,
    difficulty: "easy",
    title: "Two-Hand Independence",
    composer: "Warm-up",
    subtitle: "Warm-up · easy · left hand blue, right hand yellow",
    file: "songs/warmup-two-hands.mid",
    sheet: "songs/warmup-two-hands.musicxml",
    leftHand: "#4fc3dc",
    rightHand: "#f2d21b",
  },
];

// Compose level suffixes in the language of this page (switching language reloads it)
for (const song of BUILTIN_SONGS) {
  if (song.titleLevel) {
    registerLeveledTitle(song.title, song.titleLevel);
    song.title = titleWithLevel(song.title, song.titleLevel);
  }
}

/** The 37 songs followed by the 4 warm-ups */
export const ALL_BUILTIN: BuiltinSong[] = [...BUILTIN_SONGS, ...WARMUP_SONGS];

export function isWarmup(song: { id: string } | null | undefined): boolean {
  return !!song && WARMUP_SONGS.some((w) => w.id === song.id);
}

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
  const song = builtinSongByTitle(doc.title) ?? BUILTIN_SONGS.find((s) => name.includes(s.title));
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
    return ALL_BUILTIN.find((s) => s.id === id) ?? null;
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

/** The built-in song an open document is, by its exact title (null for the player's own files) */
export function builtinSongByTitle(title: string | undefined): BuiltinSong | null {
  const localized = title === undefined ? undefined : localizedSongTitle(title);
  return ALL_BUILTIN.find((s) => s.title === localized) ?? null;
}

/**
 * Composer line of a home song card: "N · composer". No difficulty fallback (cards
 * 1 and 2 used to say "Easy" / "Facile" while their pill said "Very easy"), and long
 * composer names are shortened to the family name so phone-landscape cards never
 * cut them with "…".
 */
const SHORT_COMPOSER: Record<string, string> = {
  "Ludwig van Beethoven": "Beethoven",
  "James Lord Pierpont": "J. L. Pierpont",
  "Klaus Badelt & Hans Zimmer": "Badelt & Zimmer",
  "Limahl & Giorgio Moroder": "Limahl & Moroder",
  "Mykola Leontovych": "Leontovych",
  "Howard Shore": "Shore",
  "Daniel Pemberton": "Pemberton",
};
export function songCardCredit(song: { order: number; composer?: string }): string {
  const c = song.composer?.trim();
  if (!c) return String(song.order);
  return song.order + " · " + (SHORT_COMPOSER[c] ?? c);
}
