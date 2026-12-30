import { currentLang, type Lang } from "../i18n";

export type TitleLevel = "very-easy" | "easy" | "intermediate";

const LABELS: Record<Lang, Record<TitleLevel, string>> = {
  en: { "very-easy": "Very Easy", easy: "Easy", intermediate: "Intermediate" },
  fr: { "very-easy": "Très facile", easy: "Facile", intermediate: "Intermédiaire" },
};

/** "He's a Pirate" + "easy" -> "He's a Pirate (Easy)" / "He's a Pirate (Facile)" */
export function titleWithLevel(
  base: string,
  level: TitleLevel,
  lang: Lang = currentLang()
): string {
  return base + " (" + LABELS[lang][level] + ")";
}

const known = new Map<string, { base: string; level: TitleLevel }>();

/** Remember both languages of a built-in title, so saved documents from either language still match. */
export function registerLeveledTitle(base: string, level: TitleLevel): void {
  for (const lang of ["en", "fr"] as const)
    known.set(titleWithLevel(base, level, lang), { base, level });
}

/** The title in the current language; unknown titles (the player's own files) are unchanged. */
export function localizedSongTitle(title: string): string {
  const k = known.get(title);
  return k ? titleWithLevel(k.base, k.level) : title;
}

/** Localize the <work-title> of a built-in sheet before rendering it. */
export function localizedSheetXml(xml: string): string {
  return xml.replace(/<work-title>([^<]*)<\/work-title>/, (whole, raw: string) => {
    const decoded = raw.replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&");
    const k = known.get(decoded);
    if (!k) return whole;
    return (
      "<work-title>" +
      raw.slice(0, raw.lastIndexOf(" (")) +
      " (" +
      LABELS[currentLang()][k.level] +
      ")</work-title>"
    );
  });
}
