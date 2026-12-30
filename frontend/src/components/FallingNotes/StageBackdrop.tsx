import { useEffect, useRef } from "react";
import { heroScore } from "../../engine/HeroScore";
import { syncEngine } from "../../engine/SyncEngine";
import { useAppStore } from "../../store/useAppStore";
import { keySticker } from "../../utils/keyStickers";

const MAX_PARTICLES = 18;
const POOL = 18;

type Particle = {
  el: HTMLSpanElement;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
};

/**
 * Livelier play background: slow gradient drift, a soft pulse on the beat,
 * sticker-coloured glows on hits, stronger with the combo, and a short
 * stage-light sweep on perfect streaks. CSS transforms and opacity only.
 */
export function StageBackdrop() {
  const enabled = useAppStore((s) => s.settings.animatedBackground !== false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const particles: Particle[] = [];
    const pool: HTMLSpanElement[] = [
      ...root.querySelectorAll<HTMLSpanElement>(".stage-bg-particle"),
    ];
    let hits = 0;
    let sweeps = 0;
    let intensity = 0.25;
    let targetIntensity = 0.25;
    let lastJudgeId = heroScore.state.lastJudge?.id ?? 0;
    let perfectStreak = 0;
    let raf = 0;
    let last = performance.now();
    let sweepUntil = 0;

    const setAttr = () => {
      const animated = enabled && !reduce && !document.hidden;
      root.dataset.animated = animated ? "true" : "false";
      root.dataset.intensity = intensity.toFixed(2);
      root.dataset.hits = String(hits);
      root.dataset.sweep = String(sweeps);
      root.dataset.particles = String(particles.length);
      root.classList.toggle("is-static", !animated);
      root.classList.toggle("is-off", !enabled);
    };

    const spawn = (midi: number | null) => {
      if (!enabled || reduce || midi == null || particles.length >= MAX_PARTICLES) return;
      const el = pool.find((p) => !particles.some((q) => q.el === p));
      if (!el) return;
      const color = keySticker(midi).color;
      const w = root.clientWidth || 1;
      const h = root.clientHeight || 1;
      const x = w * (0.18 + Math.random() * 0.64);
      const y = h * (0.55 + Math.random() * 0.28);
      el.style.background = color;
      el.style.color = color;
      el.style.opacity = "0.0";
      particles.push({
        el,
        life: 1,
        x,
        y,
        vx: (Math.random() - 0.5) * 18,
        vy: -16 - Math.random() * 22,
      });
      el.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(0.6)";
    };

    const onHero = () => {
      const judges = heroScore.state.judges ?? [];
      const fresh = judges.filter((j) => j.id > lastJudgeId);
      if (!fresh.length) return;
      lastJudgeId = fresh[fresh.length - 1].id;
      if (heroScore.state.listen) return;
      for (const j of fresh) {
        if (j.kind === "miss" || j.broke) {
          perfectStreak = 0;
          targetIntensity = 0.22;
          continue;
        }
        hits++;
        spawn(j.midi);
        if (j.kind === "perfect") perfectStreak++;
        const mult = heroScore.state.multiplier;
        targetIntensity = mult >= 4 ? 1 : mult === 3 ? 0.78 : mult === 2 ? 0.55 : 0.32;
        if (
          j.kind === "perfect" &&
          heroScore.state.streak > 0 &&
          heroScore.state.streak % 8 === 0
        ) {
          sweeps++;
          sweepUntil = performance.now() + 700;
          root.classList.remove("is-sweep");
          void root.offsetWidth;
          if (enabled && !reduce) root.classList.add("is-sweep");
        }
      }
      setAttr();
    };

    const unsub = heroScore.subscribe(onHero);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) {
        setAttr();
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      intensity += (targetIntensity - intensity) * Math.min(1, dt * 2.2);
      root.style.setProperty("--stage-intensity", intensity.toFixed(3));

      const doc = useAppStore.getState().document;
      const bpm = doc?.tempoMap?.[0]?.bpm ?? 100;
      const speed = syncEngine.state.tempoMultiplier || 1;
      const beat = 60 / Math.max(30, bpm * speed);
      const t = syncEngine.state.currentSeconds;
      const playing = syncEngine.state.status === "playing" && !syncEngine.countingDown;
      const phase = playing ? (t / beat) % 1 : 0;
      const pulse = playing && enabled && !reduce ? Math.pow(1 - phase, 2.2) : 0;
      root.style.setProperty("--stage-pulse", pulse.toFixed(3));
      root.dataset.beat = pulse.toFixed(2);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt * 1.15;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) {
          p.el.style.opacity = "0";
          particles.splice(i, 1);
          continue;
        }
        p.el.style.opacity = String(Math.max(0, p.life) * (0.35 + intensity * 0.35));
        p.el.style.transform =
          "translate3d(" +
          p.x.toFixed(1) +
          "px," +
          p.y.toFixed(1) +
          "px,0) scale(" +
          (0.7 + (1 - p.life) * 0.8).toFixed(2) +
          ")";
      }
      if (sweepUntil && now > sweepUntil) {
        root.classList.remove("is-sweep");
        sweepUntil = 0;
      }
      root.dataset.particles = String(particles.length);
      root.dataset.intensity = intensity.toFixed(2);
    };

    const onVis = () => setAttr();
    document.addEventListener("visibilitychange", onVis);
    setAttr();
    if (enabled && !reduce) raf = requestAnimationFrame(tick);
    return () => {
      unsub();
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [enabled]);

  return (
    <div
      ref={rootRef}
      className="stage-backdrop"
      data-testid="stage-backdrop"
      data-animated="false"
      aria-hidden="true"
    >
      <div className="stage-bg-drift stage-bg-drift-a" />
      <div className="stage-bg-drift stage-bg-drift-b" />
      <div className="stage-bg-pulse" />
      <div className="stage-bg-sweep" />
      <div className="stage-bg-lane" />
      {Array.from({ length: POOL }, (_, i) => (
        <span key={i} className="stage-bg-particle" />
      ))}
    </div>
  );
}
