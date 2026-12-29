import { describe, it, expect } from "vitest";
import { capShortLandscapeKeyboard, keyboardHeightFor } from "../utils/keyboardSize";

const RAW = import.meta.glob("../{i18n/index.ts,components/Hero/HeroScore.tsx}", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;
const src = (p: string) => Object.entries(RAW).find(([k]) => k.endsWith(p))![1];

describe("QA fixes 2026-12-22", () => {
  it("caps the keyboard on phone landscape home/Notes so it stays above the transport bar", () => {
    const h = keyboardHeightFor(915);
    expect(h).toBeGreaterThan(72);
    // 56 px: 72 px still left the bottom ~11 px under the playback bar (hid the note stickers)
    expect(capShortLandscapeKeyboard(h, 412, 915, "falling", false)).toBe(56);
    // sheet view keeps its own compact size, fullscreen keeps the normal size
    expect(capShortLandscapeKeyboard(56, 412, 915, "sheet", false)).toBe(56);
    expect(capShortLandscapeKeyboard(h, 412, 915, "falling", true)).toBe(h);
    // tablet landscape unchanged
    expect(capShortLandscapeKeyboard(keyboardHeightFor(1280), 800, 1280, "falling", false)).toBe(
      keyboardHeightFor(1280)
    );
  });

  it("wires the EN/FR button to toggle and persist the language", () => {
    const s = src("i18n/index.ts");
    expect(s).toContain('b.addEventListener("click"');
    expect(s).toContain('currentLang() === "fr" ? "en" : "fr"');
    expect(s).toContain("localStorage.setItem(KEY, next)");
    expect(s).toContain('url.searchParams.set("lang", next)');
  });

  it("hides Raté / Miss feedback in Demo (listen) mode", () => {
    const s = src("components/Hero/HeroScore.tsx");
    expect(s).toMatch(/if \(!shown \|\| h\.listen\) return null;/);
  });
});
