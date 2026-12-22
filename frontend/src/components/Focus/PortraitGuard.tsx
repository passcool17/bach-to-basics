import { useEffect, useState } from "react";
import { currentLang } from "../../i18n";
import { requestLandscapeFullscreen } from "../../hooks/useFocusMode";

/**
 * Phones and tablets play in landscape (Pascal, Dec 22, 2026). When such a
 * device is held in portrait, a full-screen message asks to turn it, with a
 * button that goes full screen and locks landscape (needs a tap on Android).
 * Desktop windows never show it: it needs a touch screen (coarse pointer).
 */
function isPortraitTouch(): boolean {
  if (typeof window === "undefined") return false;
  const portrait = window.innerHeight > window.innerWidth;
  const touch =
    window.matchMedia?.("(pointer: coarse)").matches || (navigator.maxTouchPoints ?? 0) > 0;
  const small = Math.min(window.screen?.width ?? 9999, window.screen?.height ?? 9999) <= 1366;
  return portrait && touch && small;
}

export function PortraitGuard() {
  const [show, setShow] = useState(isPortraitTouch);
  useEffect(() => {
    const on = () => setShow(isPortraitTouch());
    window.addEventListener("resize", on);
    window.addEventListener("orientationchange", on);
    return () => {
      window.removeEventListener("resize", on);
      window.removeEventListener("orientationchange", on);
    };
  }, []);
  if (!show) return null;
  const fr = currentLang() === "fr";
  return (
    <div
      data-testid="portrait-guard"
      role="dialog"
      aria-modal="true"
      aria-label={fr ? "Mode paysage" : "Landscape mode"}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 22,
        padding: 28,
        textAlign: "center",
        background: "radial-gradient(ellipse at 50% 35%, #1b1d24 0%, #07080a 70%)",
        color: "#f2f3f5",
        fontFamily: "inherit",
      }}
    >
      <svg
        width="120"
        height="120"
        viewBox="0 0 120 120"
        fill="none"
        stroke="#f2d21b"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="44" y="14" width="32" height="56" rx="5" transform="rotate(-90 44 42)" opacity="0.35" />
        <g>
          <rect x="22" y="44" width="76" height="40" rx="6" />
          <line x1="88" y1="64" x2="88.01" y2="64" strokeWidth="6" />
        </g>
        <path d="M30 30 A34 34 0 0 1 88 26" stroke="#4fc3dc" />
        <path d="M84 16 L90 27 L78 29" stroke="#4fc3dc" />
      </svg>
      <p style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.35, maxWidth: 420, margin: 0 }}>
        {fr
          ? "Tourne ton téléphone ou ta tablette en mode paysage pour jouer au piano"
          : "Rotate your phone or tablet to landscape to play"}
      </p>
      <button
        data-testid="portrait-guard-button"
        onClick={() => void requestLandscapeFullscreen()}
        style={{
          minHeight: 52,
          padding: "12px 24px",
          borderRadius: 999,
          border: "none",
          background: "#f2d21b",
          color: "#111",
          fontSize: 17,
          fontWeight: 800,
          fontFamily: "inherit",
          cursor: "pointer",
          boxShadow: "0 6px 24px rgba(242,210,27,0.35)",
        }}
      >
        {fr ? "Passer en plein écran paysage" : "Switch to landscape fullscreen"}
      </button>
    </div>
  );
}
