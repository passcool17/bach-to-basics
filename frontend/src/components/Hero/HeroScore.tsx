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
import { keySticker } from "../../utils/keyStickers";
import { syncEngine } from "../../engine/SyncEngine";
import { popOutline } from "../../utils/popContrast";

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
    good: "Super !",
    ok: "Bien",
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
    good: "Great!",
    ok: "Good",
    miss: "Miss",
    results: "Well done!",
    keepGoing: "Keep going!",
    bestStreak: "Max combo",
    accuracy: "Accuracy",
    best: "Best score",
    newBest: "New record!",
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
  // Animated score roll-up: the displayed score ticks up to the real value.
  const [shownScore, setShownScore] = useState(h.score);
  const shownRef = useRef(h.score);
  const [pulse, setPulse] = useState(false);
  const lastBreak = useRef(h.breakId);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    const target = h.score;
    const reduce =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target <= shownRef.current) {
      shownRef.current = target;
      setShownScore(target);
      return;
    }
    const from = shownRef.current;
    const gain = target - from;
    if (gain >= 300) {
      setPulse(true);
      window.setTimeout(() => setPulse(false), 450);
    }
    const start = performance.now();
    const dur = Math.min(600, 180 + gain);
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur);
      const v = Math.round(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      if (v !== shownRef.current) {
        shownRef.current = v;
        setShownScore(v);
      }
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [h.score]);
  useEffect(() => {
    if (h.breakId !== lastBreak.current) {
      lastBreak.current = h.breakId;
      setBroken(true);
      const id = window.setTimeout(() => setBroken(false), 500);
      return () => window.clearTimeout(id);
    }
  }, [h.breakId]);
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
      className={
        "hero-hud mult-" + h.multiplier + (bump ? " is-tierup" : "") + (broken ? " is-break" : "")
      }
      data-break={broken ? "1" : "0"}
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
        <span
          data-testid="hero-score"
          data-score={h.score}
          className={pulse ? "hero-score-pulse" : undefined}
          style={{ fontSize: 17, fontWeight: 800 }}
        >
          {shownScore.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA")}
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
      <span
        className="hero-pips"
        aria-hidden="true"
        data-testid="hero-pips"
        data-fill={h.multiplier >= 4 ? 10 : h.streak % 10}
      >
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

const POP_POOL = 12;

function spawnPop(
  layerEl: HTMLDivElement,
  next: { current: number },
  midi: number,
  points: number
) {
  const kb = document.querySelector("[data-piano-keyboard]");
  const host = layerEl.parentElement;
  if (!kb || !host) return;
  const kr = kb.getBoundingClientRect();
  const hr = host.getBoundingClientRect();
  let cx = kr.width / 2;
  try {
    const st = JSON.parse(kb.getAttribute("data-stickers") || "null");
    const k = st?.keys?.find((q: { midi: number }) => q.midi === midi);
    if (k) cx = k.key.x + k.key.w / 2;
    else {
      // stickers off: spread keys evenly (22 white keys C2-C5)
      const whites = [0, 2, 4, 5, 7, 9, 11];
      let wi = 0;
      for (let m = 36; m < midi; m++) if (whites.includes(m % 12)) wi++;
      const ww = kr.width / 22;
      cx = whites.includes(midi % 12) ? (wi + 0.5) * ww : wi * ww;
    }
  } catch {
    /* keep centre */
  }
  const el = layerEl.children[next.current % POP_POOL] as HTMLElement;
  next.current++;
  const sticker = keySticker(midi);
  const color = sticker.white ? sticker.textColor : "#ffffff";
  el.style.left = kr.left - hr.left + cx + "px";
  // The popup is anchored by its bottom edge (translateY(-100%)), 2 px above
  // the keyboard top, and rises from there: it never enters the keyboard.
  el.style.top = kr.top - hr.top - 2 + "px";
  el.style.color = color;
  el.style.setProperty("-webkit-text-stroke-color", popOutline(color));
  el.dataset.outline = popOutline(color);
  el.dataset.color = color;
  el.dataset.midi = String(midi);
  el.textContent = "+" + points;
  el.classList.remove("is-on");
  void el.offsetWidth;
  el.classList.add("is-on");
}

/**
 * Floating "+points" rising from the key that was hit, colour-matched to that
 * key's sticker letter (white on black keys). Fixed pool of elements reused in
 * turn: no element is created per hit. Hidden with prefers-reduced-motion.
 */
export function HeroPops() {
  const h = useHero();
  const layer = useRef<HTMLDivElement>(null);
  const next = useRef(0);
  const lastId = useRef(h.lastJudge?.id ?? 0);
  const lastBump = useRef(h.multBump);
  const lastBreak = useRef(h.breakId);
  const judges = h.judges;
  useEffect(() => {
    // Every judgement newer than the last one shown: a chord lands several
    // hits before React renders, and each hit gets its own popup.
    const fresh = (judges ?? []).filter((q) => q.id > lastId.current);
    if (!fresh.length) return;
    lastId.current = fresh[fresh.length - 1].id;
    if (h.listen) return;
    const reduce =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const j of fresh) {
      if (j.levelUp && h.multBump !== lastBump.current) {
        lastBump.current = h.multBump;
        syncEngine.audio.playScoreSound("levelup");
      } else if (j.broke && h.breakId !== lastBreak.current) {
        lastBreak.current = h.breakId;
        syncEngine.audio.playScoreSound("break");
      } else if (j.kind !== "miss") {
        syncEngine.audio.playScoreSound("sparkle");
      }
      if (j.broke) lastBreak.current = h.breakId;
      if (reduce || j.kind === "miss" || j.midi === null || !layer.current) continue;
      spawnPop(layer.current, next, j.midi, j.points);
    }
  }, [judges, h.listen, h.multBump, h.breakId]);
  return (
    <div ref={layer} className="hero-pops" data-testid="hero-pops" aria-hidden="true">
      {Array.from({ length: POP_POOL }, (_, i) => (
        <span key={i} className="hero-pop" />
      ))}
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
        left: 40,
        top: 92,
        transform: "none",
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
  const [burst, setBurst] = useState<{ n: number; id: number; breakId: number } | null>(null);
  const last = useRef(h.streak);
  const id = useRef(0);
  useEffect(() => {
    const before = last.current;
    last.current = h.streak;
    if (h.streak > before && COMBOS.includes(h.streak)) {
      setBurst({ n: h.streak, id: ++id.current, breakId: h.breakId });
    }
  }, [h.streak, h.breakId]);
  useEffect(() => {
    if (!burst) return;
    const timer = window.setTimeout(() => setBurst(null), 1100);
    return () => window.clearTimeout(timer);
  }, [burst]);
  // Hidden as soon as the streak is reset (breakId changes on a wrong key or missed note)
  if (!burst || h.listen || h.breakId !== burst.breakId) return null;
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
  // End tally: the score counts up, with quiet ticks, then the record flash.
  const target = r?.score ?? 0;
  const [tally, setTally] = useState(0);
  const [tallyDone, setTallyDone] = useState(false);
  useEffect(() => {
    if (!open) return;
    const reduce =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || target <= 0) {
      const id = requestAnimationFrame(() => {
        setTally(target);
        setTallyDone(true);
      });
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    const dur = 1100;
    let raf = 0;
    let lastTick = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / dur);
      setTally(Math.round(target * (1 - Math.pow(1 - k, 2))));
      if (now - lastTick > 90) {
        lastTick = now;
        syncEngine.audio.playScoreSound("tick");
      }
      if (k < 1) raf = requestAnimationFrame(step);
      else {
        setTallyDone(true);
        if (r?.newBest) syncEngine.audio.playScoreSound("record");
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, target]);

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
      <b data-testid={testId} data-target={testId === "hero-results-score" ? r.score : undefined}>
        {value}
      </b>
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
        {r.newBest && tallyDone && (
          <div className="victory-best is-flash" data-testid="new-best">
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
          {stat(t.score, num(tally), "hero-results-score")}
          {stat(t.best, num(r.best), "victory-best-score")}
        </div>
        <div className="victory-grades" data-testid="victory-grades">
          {(
            [
              ["perfect", r.grades?.perfect ?? 0],
              ["good", r.grades?.good ?? 0],
              ["ok", r.grades?.ok ?? 0],
              ["miss", r.grades?.miss ?? 0],
            ] as [Judgement, number][]
          ).map(([k, n]) => (
            <span key={k} data-testid={"grade-" + k} style={{ color: JUDGE_COLOR[k] }}>
              {t[k]} <b>{n}</b>
            </span>
          ))}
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
