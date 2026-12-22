/**
 * Guitar Hero-style score: HUD (score, streak, multiplier), floating hit
 * feedback near the strike line, end-of-song results card, and the
 * Jouer / Écoute (Play / Listen) toggle. Logic: engine/HeroScore.ts.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { heroScore, type HeroState, type Judgement } from "../../engine/HeroScore";
import { useAppStore } from "../../store/useAppStore";
import { currentLang } from "../../i18n";
import { BUILTIN_SONGS, currentBuiltinSong, openBuiltinSong } from "../../songs/builtinSongs";

function useHero(): HeroState {
  return useSyncExternalStore(
    (cb) => heroScore.subscribe(cb),
    () => heroScore.state
  );
}

const T = {
  fr: {
    score: "Score",
    streak: "Série",
    perfect: "Parfait !",
    good: "Bien !",
    ok: "OK",
    miss: "Raté",
    results: "Résultats",
    bestStreak: "Meilleure série",
    accuracy: "Précision",
    best: "Meilleur score",
    newBest: "Nouveau record !",
    replay: "Rejouer",
    next: "Chanson suivante",
    close: "Fermer",
    play: "Jouer",
    listen: "Démo",
    playTitle: "Mode Jouer : tes notes ne sonnent que si tu les joues (comme Guitar Hero)",
    listenTitle: "Mode Démo : la chanson se joue toute seule, pour l’écouter avant de jouer",
  },
  en: {
    score: "Score",
    streak: "Streak",
    perfect: "Perfect!",
    good: "Good!",
    ok: "OK",
    miss: "Miss",
    results: "Results",
    bestStreak: "Best streak",
    accuracy: "Accuracy",
    best: "Best score",
    newBest: "New best!",
    replay: "Replay",
    next: "Next song",
    close: "Close",
    play: "Play",
    listen: "Demo",
    playTitle: "Play mode: your notes only sound when you play them (like Guitar Hero)",
    listenTitle: "Demo mode: the song plays by itself, to hear it before you play",
  },
};
const txt = () => T[currentLang() === "fr" ? "fr" : "en"];

const JUDGE_COLOR: Record<Judgement, string> = {
  perfect: "#f2d21b",
  good: "#4fc3dc",
  ok: "#c7d2fe",
  miss: "#f87171",
};

/** Score HUD, top-left of the music area (top-right in full screen). */
export function HeroHud({ focus }: { focus: boolean }) {
  const h = useHero();
  const doc = useAppStore((s) => s.document);
  const appMode = useAppStore((s) => s.appMode);
  const layoutMode = useAppStore((s) => s.settings.layoutMode);
  const [bump, setBump] = useState(false);
  const lastBump = useRef(h.multBump);
  useEffect(() => {
    if (h.multBump !== lastBump.current) {
      lastBump.current = h.multBump;
      setBump(true);
      const id = window.setTimeout(() => setBump(false), 700);
      return () => window.clearTimeout(id);
    }
  }, [h.multBump]);
  if (!doc || appMode !== "practice" || layoutMode === "sheet") return null;
  const t = txt();
  return (
    <div
      data-testid="hero-hud"
      data-mult={h.multiplier}
      className={"hero-hud mult-" + h.multiplier + (bump ? " is-tierup" : "")}
      style={{
        position: "absolute",
        top: focus ? 8 : 48,
        ...(focus ? { right: 8 } : { left: 40 }),
        zIndex: 25,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "4px 8px 4px 10px",
        borderRadius: 12,
        background: "rgba(10,11,16,0.72)",
        border: "1px solid rgba(255,255,255,0.12)",
        color: "#f2f3f5",
        pointerEvents: "none",
        fontVariantNumeric: "tabular-nums",
        backdropFilter: "blur(4px)",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
        <span
          style={{
            fontSize: 9,
            letterSpacing: 0.6,
            opacity: 0.7,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          {t.score}
        </span>
        <span data-testid="hero-score" style={{ fontSize: 17, fontWeight: 800 }}>
          {h.score.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA")}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.05 }}>
        <span
          style={{
            fontSize: 9,
            letterSpacing: 0.6,
            opacity: 0.7,
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          {t.streak}
        </span>
        <span data-testid="hero-streak" style={{ fontSize: 15, fontWeight: 700 }}>
          {h.streak}
        </span>
      </div>
      <span className="hero-pips" aria-hidden="true" data-testid="hero-pips">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className={h.multiplier >= 4 || h.streak % 10 > i ? "on" : ""} />
        ))}
      </span>
      <span
        data-testid="hero-multiplier"
        className={"hero-mult mult-" + h.multiplier + (bump ? " is-bump" : "")}
        style={{
          minWidth: 34,
          height: 28,
          padding: "0 6px",
          borderRadius: 8,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 900,
          fontSize: 15,
        }}
      >
        ×{h.multiplier}
      </span>
    </div>
  );
}

/** Brief floating judgement just above the strike line. */
export function HeroFeedback() {
  const h = useHero();
  const j = h.lastJudge;
  const [hiddenId, setHiddenId] = useState(0);
  const jid = j?.id ?? 0;
  useEffect(() => {
    if (!jid) return;
    const id = window.setTimeout(() => setHiddenId(jid), 650);
    return () => window.clearTimeout(id);
  }, [jid]);
  const shown = j && j.id !== hiddenId ? j : null;
  // Demo (listen) mode plays by itself: no "Raté" / "Miss" feedback
  if (!shown || h.listen) return null;
  const t = txt();
  return (
    <div
      key={shown.id}
      data-testid="hero-feedback"
      className="hero-feedback"
      aria-live="polite"
      style={{
        position: "absolute",
        left: "50%",
        bottom: "30%",
        transform: "translateX(-50%)",
        zIndex: 26,
        pointerEvents: "none",
        fontWeight: 900,
        fontSize: 22,
        letterSpacing: 0.3,
        color: JUDGE_COLOR[shown.kind as Judgement],
        textShadow: "0 0 12px rgba(0,0,0,0.9), 0 2px 4px rgba(0,0,0,0.8)",
      }}
    >
      {t[shown.kind as Judgement]}
    </div>
  );
}

/** Jouer / Écoute toggle, in the transport bar. */
export function HeroModeToggle() {
  const h = useHero();
  const t = txt();
  const opt = (listen: boolean, label: string, title: string) => {
    const active = h.listen === listen;
    return (
      <button
        onClick={() => heroScore.setListen(listen)}
        aria-pressed={active}
        title={title}
        data-testid={listen ? "hero-mode-listen" : "hero-mode-play"}
        style={{
          padding: "3px 9px",
          borderRadius: 999,
          border: "none",
          fontSize: 12,
          fontWeight: 700,
          fontFamily: "inherit",
          cursor: "pointer",
          background: active ? "#f2d21b" : "transparent",
          color: active ? "#111" : "var(--color-text-muted)",
        }}
      >
        {label}
      </button>
    );
  };
  return (
    <div
      role="group"
      aria-label={t.play + " / " + t.listen}
      data-testid="hero-mode"
      className="flex items-center shrink-0"
      style={{
        padding: 2,
        borderRadius: 999,
        background: "var(--color-surface-2)",
        border: "1px solid var(--color-border)",
      }}
    >
      {opt(false, t.play, t.playTitle)}
      {opt(true, t.listen, t.listenTitle)}
    </div>
  );
}

/** End-of-song results card. */
export function HeroResults() {
  const h = useHero();
  const play = useAppStore((s) => s.play);
  const r = h.result;
  if (!r) return null;
  const t = txt();
  const cur = currentBuiltinSong();
  const next = cur ? BUILTIN_SONGS.find((s) => s.order === cur.order + 1) : undefined;
  const btn = (primary: boolean): React.CSSProperties => ({
    minHeight: 42,
    padding: "8px 18px",
    borderRadius: 999,
    border: primary ? "none" : "1px solid var(--color-border)",
    background: primary ? "#f2d21b" : "var(--color-surface-2)",
    color: primary ? "#111" : "var(--color-text)",
    fontWeight: 800,
    fontSize: 15,
    fontFamily: "inherit",
    cursor: "pointer",
  });
  const stat = (label: string, value: React.ReactNode) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
      <span style={{ fontSize: 11, opacity: 0.7, textTransform: "uppercase", letterSpacing: 0.5 }}>
        {label}
      </span>
      <span style={{ fontSize: 20, fontWeight: 800 }}>{value}</span>
    </div>
  );
  return (
    <div
      data-testid="hero-results"
      role="dialog"
      aria-label={t.results}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(0,0,0,0.55)",
        padding: 12,
      }}
      onClick={() => heroScore.dismissResult()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(440px, 100%)",
          maxHeight: "100%",
          overflow: "auto",
          borderRadius: 18,
          padding: "16px 20px",
          background: "var(--color-surface)",
          color: "var(--color-text)",
          border: "1px solid var(--color-border)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 13, opacity: 0.7, textTransform: "uppercase", letterSpacing: 1 }}>
          {t.results}
        </div>
        <div
          aria-label={r.stars + " / 5"}
          style={{ fontSize: 30, lineHeight: 1.2, letterSpacing: 3 }}
        >
          {[1, 2, 3, 4, 5].map((i) => (
            <span key={i} style={{ color: i <= r.stars ? "#f2d21b" : "rgba(150,150,160,0.35)" }}>
              ★
            </span>
          ))}
        </div>
        <div
          data-testid="hero-results-score"
          style={{ fontSize: 38, fontWeight: 900, lineHeight: 1.1 }}
        >
          {r.score.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA")}
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            margin: "12px 0",
          }}
        >
          {stat(t.bestStreak, r.bestStreak)}
          {stat(t.accuracy, r.accuracy + " %")}
          {stat(t.best, r.best.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA"))}
        </div>
        {r.newBest && (
          <div style={{ color: "#f2d21b", fontWeight: 800, marginBottom: 8 }}>{t.newBest}</div>
        )}
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          <button
            data-testid="hero-replay"
            style={btn(true)}
            onClick={() => {
              heroScore.dismissResult();
              useAppStore.getState().stop();
              play();
            }}
          >
            {t.replay}
          </button>
          {next && (
            <button
              style={btn(false)}
              onClick={() => {
                heroScore.dismissResult();
                void openBuiltinSong(next);
              }}
            >
              {t.next}
            </button>
          )}
          <button style={btn(false)} onClick={() => heroScore.dismissResult()}>
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
