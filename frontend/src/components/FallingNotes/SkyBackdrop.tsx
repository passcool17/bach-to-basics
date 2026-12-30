import { useEffect, useRef } from "react";
import { useAppStore } from "../../store/useAppStore";
import { useSkyWeather, applyLiveSkyToDocument } from "../../hooks/useSkyWeather";
import type { SkyLook } from "../../utils/skyWeather";
import { heroScore } from "../../engine/HeroScore";
import {
  SILHOUETTE_LAYERS,
  comboGlowStrength,
  easeTo,
  farParticleKind,
  layerDrift,
  silhouetteTint,
} from "../../utils/skyDepth";

interface Drop {
  x: number;
  y: number;
  v: number;
  s: number;
  p: number;
}

/**
 * Live sky backdrop behind the falling notes: gradient by time of day and
 * temperature, sun / moon / stars, and subtle weather (clouds, fog, rain,
 * snow, distant storm flashes). Drawn on a 2D canvas under the transparent
 * Pixi canvas; animation is capped around 30 fps and stops when hidden.
 */
export function SkyBackdrop() {
  const { enabled, look } = useSkyWeather();
  const animated = useAppStore((s) => s.settings.animatedBackground !== false);
  const ref = useRef<HTMLCanvasElement>(null);
  const lookRef = useRef<SkyLook>(look);
  useEffect(() => {
    lookRef.current = look;
    const root = document.documentElement;
    root.dataset.skyBand = look.band;
    root.dataset.skyTemp = look.temp;
    root.style.setProperty("--sky-accent", look.accent);
    window.dispatchEvent(new Event("piano-hero-sky-look"));
  }, [look]);

  useEffect(() => {
    applyLiveSkyToDocument(enabled);
    window.dispatchEvent(new Event("piano-hero-live-sky"));
    return () => {
      applyLiveSkyToDocument(false);
      window.dispatchEvent(new Event("piano-hero-live-sky"));
    };
  }, [enabled]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !enabled) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = !animated || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let drops: Drop[] = [];
    let flakes: Drop[] = [];
    let clouds: Drop[] = [];
    // Depth particles: far (soft) and near (fewer, crisper), fixed seeds
    const seeded = (i: number, k: number) =>
      ((((i * 9301 + k * 49297) % 233280) + 233280) % 233280) / 233280;
    const farP = Array.from({ length: 46 }, (_, i) => ({
      x: seeded(i, 1),
      y: seeded(i, 2) * 0.92,
      s: 1.2 + seeded(i, 3) * 1.6,
      p: seeded(i, 4) * 6.28,
      v: 0.004 + seeded(i, 5) * 0.006,
    }));
    const nearP = Array.from({ length: 12 }, (_, i) => ({
      x: seeded(i, 7),
      y: seeded(i, 8),
      s: 1 + seeded(i, 9) * 0.9,
      p: seeded(i, 10) * 6.28,
      v: 0.012 + seeded(i, 11) * 0.01,
    }));
    let glow = 0;
    const stars = Array.from({ length: 90 }, (_, i) => {
      const r = ((i * 9301 + 49297) % 233280) / 233280;
      const r2 = ((i * 4099 + 12347) % 233280) / 233280;
      const r3 = ((i * 7919 + 313) % 1000) / 1000;
      return { x: r, y: r2 * 0.9, s: 0.5 + r3 * 1.1, p: r3 * 6.28 };
    });

    const resize = () => {
      const parent = canvas.parentElement;
      w = parent?.clientWidth || window.innerWidth;
      h = parent?.clientHeight || 400;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * h) / 9000);
      drops = Array.from({ length: Math.min(220, n * 2) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        v: 380 + Math.random() * 220,
        s: 9 + Math.random() * 9,
        p: Math.random(),
      }));
      flakes = Array.from({ length: Math.min(140, n) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        v: 22 + Math.random() * 26,
        s: 1 + Math.random() * 1.8,
        p: Math.random() * 6.28,
      }));
      clouds = Array.from({ length: 5 }, (_, i) => ({
        x: (i / 5) * w + Math.random() * 80,
        y: h * (0.08 + Math.random() * 0.4),
        v: 4 + Math.random() * 6,
        s: w * (0.12 + Math.random() * 0.12),
        p: 0.5 + Math.random() * 0.5,
      }));
      draw(performance.now() / 1000, 0);
    };

    let last = performance.now();
    let flash = 0;
    let nextFlash = 6 + Math.random() * 8;

    const draw = (t: number, dt: number) => {
      const L = lookRef.current;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, L.colors[0]);
      g.addColorStop(0.55, L.colors[1]);
      g.addColorStop(1, L.colors[2]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Horizon glow (dawn/dusk amber, icy frost, warm gold)
      {
        const hg = ctx.createLinearGradient(0, h * 0.55, 0, h);
        hg.addColorStop(0, L.horizon.replace(/,[\d.]+\)$/, ",0)"));
        hg.addColorStop(1, L.horizon);
        ctx.fillStyle = hg;
        ctx.fillRect(0, h * 0.55, w, h * 0.45);
      }

      // Frost sheen: faint crystalline sparkle near the horizon when below 0 °C
      if (L.temp === "icy") {
        ctx.fillStyle = "#e6f6ff";
        for (let i = 0; i < 26; i++) {
          const fx = ((i * 7919) % 1000) / 1000;
          const fy = 0.62 + (((i * 104729) % 1000) / 1000) * 0.36;
          const tw = reduce ? 0.5 : 0.35 + 0.3 * Math.sin(t * 1.3 + i);
          ctx.globalAlpha = 0.35 * tw + 0.1;
          const x = fx * w;
          const y = fy * h;
          const d = 1.2 + (i % 3) * 0.6;
          ctx.fillRect(x - d, y - 0.4, d * 2, 0.8);
          ctx.fillRect(x - 0.4, y - d, 0.8, d * 2);
        }
        ctx.globalAlpha = 1;
      }

      // Stars
      if (L.stars > 0) {
        for (const s of stars) {
          const tw = reduce ? 1 : 0.7 + 0.3 * Math.sin(t * 0.9 + s.p);
          ctx.globalAlpha = L.stars * 0.55 * tw;
          ctx.fillStyle = "#fff4dc";
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * h, s.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Sun or moon, upper right (below the song switcher buttons)
      const R = Math.max(22, Math.min(54, w * 0.04));
      const cx = w - R * 1.8;
      const cy = R * 1.7 + 64;
      if (L.sun) {
        const low = L.band !== "day";
        const core = low ? "255,196,110" : L.temp === "warm" ? "255,214,90" : "255,226,120";
        const icy = L.temp === "icy" && !low;
        // wide golden halo
        const halo = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, R * 4.2);
        halo.addColorStop(0, "rgba(" + core + ",0.70)");
        halo.addColorStop(0.35, "rgba(" + core + ",0.28)");
        halo.addColorStop(1, "rgba(" + core + ",0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.fillRect(cx - R * 4.2, cy - R * 4.2, R * 8.4, R * 8.4);
        // soft radial rays
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(reduce ? 0 : t * 0.02);
        const rays = 12;
        for (let i = 0; i < rays; i++) {
          ctx.rotate((Math.PI * 2) / rays);
          const rg = ctx.createLinearGradient(0, 0, R * 3.2, 0);
          rg.addColorStop(0, "rgba(" + core + ",0.42)");
          rg.addColorStop(1, "rgba(" + core + ",0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(R * 0.7, -R * 0.16);
          ctx.lineTo(R * 3.2, -R * 0.05);
          ctx.lineTo(R * 3.2, R * 0.05);
          ctx.lineTo(R * 0.7, R * 0.16);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        // bright warm core with a golden rim
        const disc = ctx.createRadialGradient(
          cx - R * 0.2,
          cy - R * 0.2,
          R * 0.1,
          cx,
          cy,
          R * 0.85
        );
        disc.addColorStop(0, "#fffbe6");
        disc.addColorStop(0.55, "rgb(" + core + ")");
        disc.addColorStop(1, icy ? "#ffd35c" : "#ffb833");
        ctx.globalAlpha = 1;
        ctx.fillStyle = disc;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else if (L.moon) {
        const halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.4);
        halo.addColorStop(0, "rgba(226,214,190,0.34)");
        halo.addColorStop(1, "rgba(200,170,120,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.fillRect(cx - R * 2.4, cy - R * 2.4, R * 4.8, R * 4.8);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#efe3c4";
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(cx - R * 0.42, cy - R * 0.12, R * 0.92, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Drifting clouds
      if (L.clouds > 0) {
        for (const c of clouds) {
          if (!reduce) c.x += c.v * dt;
          if (c.x - c.s > w) c.x = -c.s;
          const cg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.s);
          const tint =
            L.band === "day" ? "255,255,255" : L.band === "night" ? "120,128,150" : "230,190,180";
          cg.addColorStop(
            0,
            "rgba(" +
              tint +
              "," +
              (L.clouds * (L.band === "day" ? 0.8 : 0.7) * c.p).toFixed(3) +
              ")"
          );
          cg.addColorStop(1, "rgba(" + tint + ",0)");
          ctx.globalAlpha = 1;
          ctx.fillStyle = cg;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.scale(1, 0.45);
          ctx.translate(-c.x, -c.y);
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.s, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Fog: soft horizontal mist bands
      if (L.fog) {
        for (let i = 0; i < 3; i++) {
          const y = h * (0.3 + i * 0.22) + (reduce ? 0 : Math.sin(t * 0.15 + i) * 8);
          const fg = ctx.createLinearGradient(0, y - 40, 0, y + 40);
          fg.addColorStop(0, "rgba(190,195,205,0)");
          fg.addColorStop(0.5, "rgba(190,195,205,0.10)");
          fg.addColorStop(1, "rgba(190,195,205,0)");
          ctx.fillStyle = fg;
          ctx.fillRect(0, y - 40, w, 80);
        }
      }

      // Rain streaks
      if (L.rain > 0) {
        ctx.strokeStyle =
          (L.band === "day" ? "rgba(235,245,255," : "rgba(180,210,240,") +
          (0.3 * L.rain + 0.1).toFixed(3) +
          ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const d of drops) {
          if (!reduce) {
            d.y += d.v * dt;
            d.x -= d.v * dt * 0.12;
          }
          if (d.y > h) {
            d.y = -d.s;
            d.x = Math.random() * (w + 40);
          }
          if (d.x < -10) d.x += w + 20;
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - d.s * 0.12, d.y + d.s);
        }
        ctx.stroke();
      }

      // Snow flakes
      if (L.snow > 0) {
        ctx.fillStyle = "rgba(245,250,255,0.8)";
        for (const f of flakes) {
          if (!reduce) {
            f.y += f.v * dt;
            f.p += dt * 0.8;
            f.x += Math.sin(f.p) * 10 * dt;
          }
          if (f.y > h + 4) {
            f.y = -4;
            f.x = Math.random() * w;
          }
          ctx.globalAlpha = 0.35 + 0.3 * (f.s / 2.8);
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ── Depth: 3 soft parallax cloud / horizon silhouette layers ──
      {
        const { rgb, k } = silhouetteTint(L.band, L.mood);
        SILHOUETTE_LAYERS.forEach((lay, li) => {
          const drift = layerDrift(t, lay.speed, reduce);
          const base = h * lay.y;
          const amp = h * lay.amp;
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w + 8; x += 8) {
            const u = (x + drift) / lay.wave;
            const y =
              base -
              amp *
                (0.55 * Math.sin(u * Math.PI * 2 + li * 1.7) +
                  0.3 * Math.sin(u * Math.PI * 3.3 + li) +
                  0.15 * Math.sin(u * Math.PI * 5.1));
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          const sg = ctx.createLinearGradient(0, base - amp, 0, h);
          const a = Math.min(0.34, lay.alpha * k);
          sg.addColorStop(0, "rgba(" + rgb + "," + a.toFixed(3) + ")");
          sg.addColorStop(1, "rgba(" + rgb + "," + (a * 0.45).toFixed(3) + ")");
          ctx.globalAlpha = 1;
          ctx.fillStyle = sg;
          ctx.fill();
        });
      }

      // ── Depth particles: far soft layer + near crisp layer ──
      {
        const kind = farParticleKind(L.band, L.mood);
        const night = L.band === "night";
        for (const f of farP) {
          const x = ((((f.x + (reduce ? 0 : t * f.v)) % 1) + 1) % 1) * w;
          let y = f.y * h;
          if (kind === "snow") y = ((f.y + (reduce ? 0 : t * 0.012)) % 1) * h;
          if (kind === "rain") {
            y = ((f.y + (reduce ? 0 : t * 0.05)) % 1) * h;
            ctx.globalAlpha = 0.12;
            ctx.strokeStyle = night ? "#b4d2f0" : "#e6f0ff";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - 1.5, y + 7);
            ctx.stroke();
            continue;
          }
          const tw = reduce ? 0.7 : 0.55 + 0.35 * Math.sin(t * 0.7 + f.p);
          if (kind === "stars") {
            ctx.globalAlpha = 0.35 * tw + 0.1;
            ctx.fillStyle = "#fff4dc";
            ctx.beginPath();
            ctx.arc(x, y, f.s * 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else if (kind === "snow") {
            ctx.globalAlpha = 0.22 * tw + 0.06;
            ctx.fillStyle = "#f5faff";
            ctx.beginPath();
            ctx.arc(x, y, f.s * 0.8, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // soft glowing dust: small radial gradient, no blur filter
            const rr = f.s * 3.2;
            const dg = ctx.createRadialGradient(x, y, 0, x, y, rr);
            const col = night ? "255,240,210" : L.band === "day" ? "255,255,255" : "255,214,160";
            dg.addColorStop(0, "rgba(" + col + "," + (0.26 * tw + 0.06).toFixed(3) + ")");
            dg.addColorStop(1, "rgba(" + col + ",0)");
            ctx.globalAlpha = 1;
            ctx.fillStyle = dg;
            ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
          }
        }
        // Near layer: a few small crisp motes, very faint so notes stay clear
        ctx.fillStyle = night ? "rgba(255,244,220,1)" : "rgba(255,255,255,1)";
        for (const n of nearP) {
          const x = ((((n.x + (reduce ? 0 : t * n.v)) % 1) + 1) % 1) * w;
          const y = ((((n.y - (reduce ? 0 : t * n.v * 0.35)) % 1) + 1) % 1) * h;
          const tw = reduce ? 0.6 : 0.45 + 0.35 * Math.sin(t * 1.1 + n.p);
          ctx.globalAlpha = 0.16 * tw + 0.04;
          ctx.beginPath();
          ctx.arc(x, y, n.s, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // ── Horizon glow right above the keys, follows the combo gently ──
      {
        const target = comboGlowStrength(heroScore.state.streak);
        glow = easeTo(glow, target, dt, reduce);
        const gh = h * (0.16 + 0.08 * glow);
        const gg = ctx.createLinearGradient(0, h - gh, 0, h);
        gg.addColorStop(0, L.horizon.replace(/,[\d.]+\)$/, ",0)"));
        gg.addColorStop(1, L.horizon);
        ctx.globalAlpha = 0.35 + 0.3 * glow;
        ctx.fillStyle = gg;
        ctx.fillRect(0, h - gh, w, gh);
        if (glow > 0.01) {
          ctx.save();
          ctx.translate(w / 2, h);
          ctx.scale(1, 0.3);
          const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.45);
          rg.addColorStop(0, L.accent);
          rg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.globalAlpha = 0.32 * glow;
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(0, 0, w * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // Distant storm: rare, soft flashes
      if (L.storm && !reduce) {
        nextFlash -= dt;
        if (nextFlash <= 0) {
          flash = 1;
          nextFlash = 7 + Math.random() * 9;
        }
        if (flash > 0) {
          flash = Math.max(0, flash - dt * 3);
          ctx.globalAlpha = 1;
          ctx.fillStyle = "rgba(200,210,255," + (0.1 * flash).toFixed(3) + ")";
          ctx.fillRect(0, 0, w, h);
        }
      }
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    let lastDraw = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden || now - lastDraw < 33) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      lastDraw = now;
      draw(now / 1000, dt);
    };
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();
    if (!reduce) raf = requestAnimationFrame(loop);
    // Reduced motion: still redraw when the weather / time band changes
    const redrawStatic = () => draw(performance.now() / 1000, 0);
    const poll = reduce ? window.setInterval(redrawStatic, 60 * 1000) : 0;
    return () => {
      cancelAnimationFrame(raf);
      if (poll) window.clearInterval(poll);
      ro.disconnect();
    };
  }, [enabled, animated]);

  if (!enabled) return null;
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-testid="sky-backdrop"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
}
