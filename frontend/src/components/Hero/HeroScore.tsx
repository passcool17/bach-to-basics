/**
 * Guitar Hero-style score: HUD (score, streak, multiplier), floating hit
 * feedback near the strike line, end-of-song results card, and the
 * Jouer / Écoute (Play / Listen) toggle. Logic: engine/HeroScore.ts.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { heroScore, type HeroState, type Judgement } from "../../engine/HeroScore";
import { useAppStore } from "../../store/useAppStore";
import { currentLang } from "../../i18n";
import { BUILTIN_SONGS, openBuiltinSong } from "../../songs/builtinSongs";
import { Crown } from "../Motivation/Motivation";
import { motivationText } from "../Motivation/text";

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
    results: "Bravo !",
    keepGoing: "Continue !",
    bestStreak: "Meilleur combo",
    accuracy: "Précision",
    best: "Meilleur score",
    newBest: "Nouveau record !",
    replay: "Rejouer",
    next: "Chanson suivante",
    home: "Accueil",
    combo: (n: number) => "Combo " + n + " !",
    tier: (level: string) => "Niveau « " + level + " » réussi !",
    assisted:
      "Mode assisté limité à 2 étoiles — joue à 2 mains à 100 % sans mode attente pour les 3 étoiles et la couronne.",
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
    results: "Well done!",
    keepGoing: "Keep going!",
    bestStreak: "Max combo",
    accuracy: "Accuracy",
    best: "Best score",
    newBest: "New best!",
    replay: "Replay",
    next: "Next song",
    home: "Home",
    combo: (n: number) => n + "x combo!",
    tier: (level: string) => level + " level complete!",
    assisted:
      "Assisted mode caps at 2 stars — play both hands at 100% without wait mode for 3 stars & crown.",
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

const COMBOS = [5, 10, 20, 30];

/** A short burst at 5, 10, 20 and 30 notes in a row, above the falling notes. */
export function HeroCombo() {
  const h = useHero();
  const [burst, setBurst] = useState<{ n: number; id: number } | null>(null);
  const last = useRef(h.streak);
  const id = useRef(0);
  useEffect(() => {
    const before = last.current;
    last.current = h.streak;
    if (h.streak > before && COMBOS.includes(h.streak)) {
      setBurst({ n: h.streak, id: ++id.current });
    }
  }, [h.streak]);
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 1100);
    return () => window.clearTimeout(timer);
  }, [burst]);
  if (!burst || h.listen) return null;
  return (
    <div key={burst.id} className="hero-combo" data-testid="hero-combo" data-combo={burst.n}>
      {txt().combo(burst.n)}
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

/** Victory screen: stars and crown, accuracy, max combo, score, then what's next. */
export function HeroResults() {
  const h = useHero();
  const play = useAppStore((s) => s.play);
  const r = h.result;
  const replayRef = useRef<HTMLButtonElement>(null);
  const open = !!r;
  useEffect(() => {
    if (!open) return;
    replayRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") heroScore.dismissResult();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!r) return null;
  const t = txt();
  const cur = BUILTIN_SONGS.find((s) => s.id === r.songId);
  const next = cur ? BUILTIN_SONGS.find((s) => s.order === cur.order + 1) : undefined;
  const num = (n: number) => n.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA");
  const home = () => {
    heroScore.dismissResult();
    useAppStore.getState().stop();
    try {
      localStorage.removeItem("piano-hero-song");
    } catch {
      /* ignore */
    }
    useAppStore.setState({ document: null });
  };
  const stat = (label: string, value: string, testId: string) => (
    <div className="victory-stat">
      <span>{label}</span>
      <b data-testid={testId}>{value}</b>
    </div>
  );
  return (
    <div
      className="victory-backdrop"
      data-testid="hero-results"
      onClick={(e) => e.target === e.currentTarget && heroScore.dismissResult()}
    >
      <div
        className="victory"
        role="dialog"
        aria-modal="true"
        aria-label={r.stars ? t.results : t.keepGoing}
      >
        {r.newTier && (
          <div className="victory-tier" data-testid="tier-banner" role="status">
            🏆 {t.tier(motivationText()[r.newTier as "easy"])}
          </div>
        )}
        <div className="victory-title">{r.stars ? t.results : t.keepGoing}</div>
        {cur && <div className="victory-song">{cur.order + ". " + cur.title}</div>}
        <div
          className="victory-stars"
          role="img"
          aria-label={r.stars + " / 3 ★"}
          data-stars={r.stars}
        >
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              aria-hidden="true"
              className={i <= r.stars ? "star on" : "star"}
              style={{ animationDelay: 0.15 + i * 0.22 + "s" }}
            >
              ★
            </span>
          ))}
          {r.crown && (
            <span className="victory-crown" data-testid="victory-crown">
              <Crown size={34} />
            </span>
          )}
        </div>
        {r.newBest && (
          <div className="victory-best" data-testid="new-best">
            {t.newBest}
          </div>
        )}
        {r.assisted && (
          <div className="victory-assisted" data-testid="victory-assisted" role="note">
            {t.assisted}
          </div>
        )}
        <div className="victory-stats">
          {stat(t.accuracy, r.accuracy + " %", "victory-accuracy")}
          {stat(t.bestStreak, String(r.bestStreak), "victory-combo")}
          {stat(t.score, num(r.score), "hero-results-score")}
          {stat(t.best, num(r.best), "victory-best-score")}
        </div>
        <div className="victory-actions">
          <button
            ref={replayRef}
            type="button"
            data-testid="hero-replay"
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
              type="button"
              className="primary"
              data-testid="hero-next"
              onClick={() => {
                heroScore.dismissResult();
                useAppStore.getState().stop();
                void openBuiltinSong(next);
              }}
            >
              {t.next}
            </button>
          )}
          <button type="button" data-testid="hero-home" onClick={home}>
            {t.home}
          </button>
        </div>
      </div>
    </div>
  );
}
