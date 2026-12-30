import type * as AlphaTab from "@coderline/alphatab";
import { currentLang } from "../i18n";

export interface SheetCredits {
  composer: string;
  arranger: string;
}

/** Readable credit lines even when the sheet is scaled down to fit a landscape screen. */
export const SHEET_CREDIT_FONTS = {
  ScoreArtist: "26px Georgia, serif",
  ScoreWords: "26px Georgia, serif",
  ScoreMusic: "26px Georgia, serif",
  ScoreWordsAndMusic: "26px Georgia, serif",
};

/** Credits of a MusicXML score that names an arranger; null for other scores. */
export function readSheetCredits(data: Uint8Array): SheetCredits | null {
  const start = new TextDecoder().decode(data.subarray(0, 64));
  if (!/^\uFEFF?\s*</.test(start)) return null; // compressed .mxl or binary score
  const xml = new TextDecoder().decode(data);
  const identification = xml.match(/<identification\b[^>]*>([\s\S]*?)<\/identification>/)?.[1];
  if (!identification || !identification.includes("arranger")) return null;
  const doc = new DOMParser().parseFromString(
    "<identification>" + identification + "</identification>",
    "application/xml"
  );
  if (doc.querySelector("parsererror")) return null;
  const creators = [...doc.documentElement.children].filter((e) => e.localName === "creator");
  const get = (type: string) =>
    creators
      .filter((e) => e.getAttribute("type") === type)
      .map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join(", ");
  const arranger = get("arranger");
  return arranger ? { composer: get("composer"), arranger } : null;
}

export function applySheetCredits(
  alphaTab: typeof AlphaTab,
  score: AlphaTab.model.Score,
  credits: SheetCredits | null
) {
  if (!credits) return;
  const { ScoreStyle, HeaderFooterStyle, ScoreSubElement } = alphaTab.model;
  score.artist = credits.composer;
  score.music = credits.arranger;
  const template = currentLang() === "fr" ? "Arrangement : %MUSIC%" : "Arrangement: %MUSIC%";
  score.style ??= new ScoreStyle();
  score.style.headerAndFooter.set(
    ScoreSubElement.Music,
    new HeaderFooterStyle(template, void 0, 2)
  );
  score.style.headerAndFooter.set(
    ScoreSubElement.WordsAndMusic,
    new HeaderFooterStyle(template, void 0, 2)
  );
}
