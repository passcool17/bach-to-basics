import { useAppStore } from "../../store/useAppStore";
import { currentLang } from "../../i18n";
import { SectionPicker } from "./SectionPicker";

/**
 * Beginner practice shortcuts in the transport row (simple UI, always visible while a song is open):
 * - Speed: cycles 100% -> 75% -> 50% -> 100% (the existing tempo multiplier, also saved per song).
 * - Hands: 2 mains / Droite / Gauche (Both / Right / Left), using the existing "active hands":
 *   the other hand becomes the backing track and is not scored; its falling notes are dimmed.
 */
const SPEEDS = [1, 0.75, 0.5];

type Hands = "both" | "right" | "left";

const T = {
  fr: {
    speed: "Vitesse",
    speedTitle: "Vitesse de lecture : touche pour passer à 75 %, 50 % ou 100 %",
    hands: "Mains",
    both: "2 mains",
    right: "Droite",
    left: "Gauche",
    bothTitle: "Jouer les deux mains",
    rightTitle: "Travailler la main droite (main gauche en accompagnement, notes estompées)",
    leftTitle: "Travailler la main gauche (main droite en accompagnement, notes estompées)",
  },
  en: {
    speed: "Speed",
    speedTitle: "Playback speed: tap to switch to 75%, 50% or 100%",
    hands: "Hands",
    both: "Both",
    right: "Right",
    left: "Left",
    bothTitle: "Play both hands",
    rightTitle: "Practise the right hand (left hand as backing, notes dimmed)",
    leftTitle: "Practise the left hand (right hand as backing, notes dimmed)",
  },
};

function currentHands(active: ReadonlySet<"left" | "right">): Hands {
  const l = active.has("left");
  const r = active.has("right");
  if (l && !r) return "left";
  if (r && !l) return "right";
  return "both";
}

export function PracticeControls() {
  const tempo = useAppStore((s) => s.tempoMultiplier);
  const active = useAppStore((s) => s.settings.activeHands);
  const hasDoc = useAppStore((s) => !!s.document);
  const t = T[currentLang() === "fr" ? "fr" : "en"];
  const pct = Math.round(tempo * 100);
  const hands = currentHands(active ?? new Set(["left", "right"]));

  const cycleSpeed = () => {
    // Nearest preset, then the next one down (wrapping back to 100%)
    let i = SPEEDS.findIndex((v) => Math.abs(v - tempo) < 0.011);
    if (i < 0)
      i = SPEEDS.reduce(
        (b, v, k) => (Math.abs(v - tempo) < Math.abs(SPEEDS[b] - tempo) ? k : b),
        0
      );
    useAppStore.getState().setTempoMultiplier(SPEEDS[(i + 1) % SPEEDS.length]);
  };
  const setHands = (h: Hands) => {
    const next = new Set<"left" | "right">(h === "both" ? ["left", "right"] : [h]);
    useAppStore.getState().setActiveHands(next);
  };

  const seg = (h: Hands, label: string, title: string) => {
    const on = hands === h;
    return (
      <button
        key={h}
        type="button"
        data-testid={"practice-hands-" + h}
        aria-pressed={on}
        aria-label={title}
        title={title}
        onClick={() => setHands(h)}
        disabled={!hasDoc}
        className="practice-seg"
        style={{
          height: 28,
          padding: "0 8px",
          borderRadius: 999,
          border: "none",
          fontSize: 12,
          fontWeight: 700,
          fontFamily: "inherit",
          cursor: "pointer",
          whiteSpace: "nowrap",
          background: on
            ? h === "left"
              ? "#4fc3dc"
              : h === "right"
                ? "#f2d21b"
                : "var(--color-accent)"
            : "transparent",
          // Selected: white on the hand / accent colour (>= 4.5:1; #111 on #9333ea was 3.5:1)
          color: on ? (h === "both" ? "#ffffff" : "#111") : "var(--color-text-muted)",
        }}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      className="practice-controls flex items-center shrink-0"
      style={{ gap: 6 }}
      data-testid="practice-controls"
    >
      <button
        type="button"
        data-testid="practice-speed"
        onClick={cycleSpeed}
        disabled={!hasDoc}
        title={t.speedTitle}
        aria-label={t.speed + " " + pct + "% — " + t.speedTitle}
        className="flex items-center gap-1 shrink-0 touch-hit"
        style={{
          height: 32,
          padding: "0 9px",
          borderRadius: 7,
          fontSize: 12,
          fontWeight: 800,
          fontFamily: "inherit",
          cursor: "pointer",
          fontVariantNumeric: "tabular-nums",
          ...(tempo !== 1
            ? {
                background: "var(--color-accent-subtle)",
                color: "var(--color-accent-text)",
                border: "1px solid var(--color-accent-subtle-border)",
              }
            : {
                background: "var(--color-surface-2)",
                color: "var(--color-text)",
                border: "1px solid var(--color-border)",
              }),
        }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M7 2v11h3v9l7-12h-4l4-8z" />
        </svg>
        {pct}%
      </button>
      <div
        role="group"
        aria-label={t.hands}
        data-testid="practice-hands"
        className="flex items-center shrink-0"
        style={{
          padding: 2,
          borderRadius: 999,
          background: "var(--color-surface-2)",
          border: "1px solid var(--color-border)",
        }}
      >
        {seg("both", t.both, t.bothTitle)}
        {seg("right", t.right, t.rightTitle)}
        {seg("left", t.left, t.leftTitle)}
      </div>
      <SectionPicker />
    </div>
  );
}
