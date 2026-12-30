/**
 * Sheets (MusicXML) shipped with the built-in songs, for GitHub Pages (no backend).
 * Kept apart from builtinSongs.ts, which imports the store (no import cycle).
 */
import { localizedSongTitle, registerLeveledTitle } from "./songTitles";

for (const base of ["He's a Pirate", "The NeverEnding Story", "Carol of the Bells", "The Lord of the Rings — The Shire"]) {
  for (const level of ["easy", "intermediate"] as const) registerLeveledTitle(base, level);
}

export const BUILTIN_SHEETS: [string, string][] = [
  ["The Lord of the Rings — The Shire (Intermédiaire)", "songs/lotr-the-shire-intermediaire.musicxml"],
  ["The Lord of the Rings — The Shire (Facile)", "songs/lotr-the-shire-facile.musicxml"],
  ["The Lord of the Rings — The Shire", "songs/lotr-the-shire.musicxml"],
  ["Carol of the Bells (Intermédiaire)", "songs/carol-of-the-bells-intermediaire.musicxml"],
  ["Carol of the Bells (Facile)", "songs/carol-of-the-bells-facile.musicxml"],
  ["Carol of the Bells", "songs/carol-of-the-bells.musicxml"],
  ["Eternia (piano solo)", "songs/eternia-piano-solo.musicxml"],
  ["Eternia", "songs/eternia.musicxml"],
  ["Auld Lang Syne", "songs/auld-lang-syne.musicxml"],
  ["Au clair de la lune", "songs/au-clair-de-la-lune.musicxml"],
  ["Ode to Joy", "songs/ode-to-joy.musicxml"],
  ["Frère Jacques", "songs/frere-jacques.musicxml"],
  ["Gymnopédie No. 1", "songs/gymnopedie-no-1.musicxml"],
  ["Twinkle, Twinkle, Little Star", "songs/twinkle-twinkle-little-star.musicxml"],
  ["Greensleeves", "songs/greensleeves.musicxml"],
  ["Silent Night", "songs/silent-night.musicxml"],
  ["Für Elise", "songs/fur-elise.musicxml"],
  ["Je te laisserai des mots", "songs/je-te-laisserai-des-mots.musicxml"],
  ["Van Gogh", "songs/van-gogh.musicxml"],
  ["He's a Pirate (Intermédiaire)", "songs/hes-a-pirate-intermediaire.musicxml"],
  ["The NeverEnding Story (Intermédiaire)", "songs/neverending-story-intermediaire.musicxml"],
  ["Canon in D", "songs/canon-in-d.musicxml"],
  ["Minuet in G Major", "songs/minuet-in-g-major.musicxml"],
  ["Clair de Lune", "songs/clair-de-lune.musicxml"],
  ["Moonlight Sonata", "songs/moonlight-sonata.musicxml"],
  ["Amazing Grace", "songs/amazing-grace.musicxml"],
  ["Happy Birthday", "songs/happy-birthday.musicxml"],
  ["He's a Pirate", "songs/hes-a-pirate-v2.musicxml"],
  ["He's a Pirate (Facile)", "songs/hes-a-pirate-facile.musicxml"],
  ["The NeverEnding Story", "songs/neverending-story-v2.musicxml"],
  ["The NeverEnding Story (Facile)", "songs/neverending-story-facile.musicxml"],
  ["Jingle Bells", "songs/jingle-bells.musicxml"],
  ["Brahms' Lullaby", "songs/brahms-lullaby.musicxml"],
  ["Mary Had a Little Lamb", "songs/mary-had-a-little-lamb.musicxml"],
  ["Alouette, gentille alouette", "songs/alouette.musicxml"],
  ["À la claire fontaine", "songs/a-la-claire-fontaine.musicxml"],
  ["London Bridge Is Falling Down", "songs/london-bridge.musicxml"],
  ["Row, Row, Row Your Boat", "songs/row-row-row-your-boat.musicxml"],
  ["When the Saints Go Marching In", "songs/when-the-saints-go-marching-in.musicxml"],
  ["Scarborough Fair", "songs/scarborough-fair.musicxml"],
  ["We Wish You a Merry Christmas", "songs/we-wish-you-a-merry-christmas.musicxml"],
  ["O Come, All Ye Faithful (Adeste Fideles)", "songs/o-come-all-ye-faithful.musicxml"],
  ["New World Symphony — Largo", "songs/new-world-largo.musicxml"],
  ["Swan Lake — Theme", "songs/swan-lake-theme.musicxml"],
  ["Morning Mood", "songs/morning-mood.musicxml"],
  ["Ave Maria", "songs/ave-maria.musicxml"],
  ["Gnossienne No. 1", "songs/gnossienne-no-1.musicxml"],
  ["Prelude in E Minor, Op. 28 No. 4", "songs/chopin-prelude-e-minor.musicxml"],
  ["Air on the G String", "songs/air-on-the-g-string.musicxml"],
  ["Spring — Four Seasons", "songs/spring-four-seasons.musicxml"],
  ["C Major Scale (1 octave)", "songs/warmup-c-major-scale.musicxml"],
  ["5-Finger Warm-up", "songs/warmup-five-finger.musicxml"],
  ["Basic Chords (C-F-G-C)", "songs/warmup-basic-chords.musicxml"],
  ["Two-Hand Independence", "songs/warmup-two-hands.musicxml"],
];

// Sheets are looked up by title: use the title of the current language.
for (const entry of BUILTIN_SHEETS) entry[0] = localizedSongTitle(entry[0]);
