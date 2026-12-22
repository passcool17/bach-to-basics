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
        className="portrait-guard-icon"
        width="150"
        height="150"
        viewBox="0 0 150 150"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pg-screen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2a2f3d" />
            <stop offset="1" stopColor="#12141b" />
          </linearGradient>
          <linearGradient id="pg-keys" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f4f5f8" />
            <stop offset="1" stopColor="#b9c0d0" />
          </linearGradient>
        </defs>
        {/* Rotation arc with arrow head */}
        <path
          d="M40 104 A48 48 0 1 1 112 100"
          stroke="#4fc3dc"
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.9"
        />
        <path
          d="M104 92 L113 101 L101 107"
          stroke="#4fc3dc"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Device: starts upright (portrait), turns to landscape */}
        <g className="portrait-guard-device">
          <rect
            x="50"
            y="33"
            width="50"
            height="84"
            rx="9"
            fill="url(#pg-screen)"
            stroke="#f2d21b"
            strokeWidth="3.5"
          />
          <rect x="56" y="41" width="38" height="68" rx="4" fill="#0a0b10" />
          {/* tiny piano on the screen */}
          <rect x="60" y="84" width="30" height="20" rx="2" fill="url(#pg-keys)" />
          {[66, 72, 78, 84].map((x) => (
            <rect key={x} x={x} y="84" width="1.2" height="20" fill="#5b6275" />
          ))}
          {[64.5, 70.5, 82.5].map((x) => (
            <rect key={x} x={x} y="84" width="3.2" height="11" rx="0.8" fill="#15171d" />
          ))}
          <rect x="62" y="52" width="6" height="16" rx="2" fill="#4fc3dc" />
          <rect x="74" y="46" width="6" height="22" rx="2" fill="#f2d21b" />
          <circle cx="75" cy="37" r="1.6" fill="#f2d21b" opacity="0.8" />
        </g>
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
