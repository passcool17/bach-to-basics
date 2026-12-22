import { useEffect, useRef } from "react";
import { useSkyWeather, applyLiveSkyToDocument } from "../../hooks/useSkyWeather";
import type { SkyLook } from "../../utils/skyWeather";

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
  const ref = useRef<HTMLCanvasElement>(null);
  const lookRef = useRef<SkyLook>(look);
  useEffect(() => {
    lookRef.current = look;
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
    const reduce = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let drops: Drop[] = [];
    let flakes: Drop[] = [];
    let clouds: Drop[] = [];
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
        const warm = L.band === "day" ? "255,236,180" : "255,170,110";
        const halo = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 3);
        halo.addColorStop(0, "rgba(" + warm + ",0.28)");
        halo.addColorStop(1, "rgba(" + warm + ",0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.fillRect(cx - R * 3, cy - R * 3, R * 6, R * 6);
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = "rgb(" + warm + ")";
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (L.moon) {
        const halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 2.4);
        halo.addColorStop(0, "rgba(216,190,140,0.18)");
        halo.addColorStop(1, "rgba(200,170,120,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = halo;
        ctx.fillRect(cx - R * 2.4, cy - R * 2.4, R * 4.8, R * 4.8);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = "#d8c49a";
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
          const tint = L.band === "day" ? "170,180,195" : "120,128,150";
          cg.addColorStop(0, "rgba(" + tint + "," + (L.clouds * 0.55 * c.p).toFixed(3) + ")");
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
        ctx.strokeStyle = "rgba(170,200,235," + (0.22 * L.rain + 0.06).toFixed(3) + ")";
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
        ctx.fillStyle = "rgba(235,242,255,0.55)";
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
  }, [enabled]);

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
