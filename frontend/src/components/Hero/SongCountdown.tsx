import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { syncEngine } from "../../engine/SyncEngine";
import { currentLang } from "../../i18n";

/** Big 3, 2, 1, then Go! above the keyboard. Lets every touch pass through. */
export function SongCountdown() {
  const countdown = useSyncExternalStore(syncEngine.subscribeCountdown, syncEngine.getCountdown);
  const active = countdown !== null;
  const [area, setArea] = useState({ top: 40, bottom: 300 });

  useLayoutEffect(() => {
    if (!active) return;
    const update = () => {
      const kb = document.querySelector("[data-piano-keyboard]")?.getBoundingClientRect();
      const header = document.querySelector("header")?.getBoundingClientRect();
      let top = header && header.height > 0 && header.bottom > 0 ? Math.min(header.bottom, 80) : 8;
      const bottom = kb && kb.height > 0 ? kb.top : window.innerHeight;
      // Keep clear of the song selector when there is still room below it
      const sw = document.querySelector('[data-testid="song-switcher"]')?.getBoundingClientRect();
      if (sw && sw.height > 0 && bottom - sw.bottom >= 110) top = Math.max(top, sw.bottom);
      setArea((a) => (a.top === top && a.bottom === bottom ? a : { top, bottom }));
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [active]);

  if (!countdown) return null;
  const go = countdown.phase === "go";
  const height = Math.max(0, area.bottom - area.top);
  const size = Math.max(72, Math.min(150, height - 24));
  const label = go ? (currentLang() === "fr" ? "Partez !" : "Go!") : countdown.phase;
  const step = go ? 3 : 3 - Number(countdown.phase);

  return (
    <div
      className="song-countdown-area"
      style={{ top: area.top, height }}
      data-testid="song-countdown"
      data-phase={countdown.phase}
      data-beat-ms={countdown.beatMs}
      role="status"
      aria-live="assertive"
    >
      <div
        key={countdown.id + "-" + countdown.phase}
        className={"song-countdown-badge" + (go ? " is-go" : "")}
        style={{
          minWidth: size,
          height: size,
          ["--countdown-font" as string]: (go ? Math.min(54, size * 0.48) : size * 0.68) + "px",
        }}
      >
        <span className="song-countdown-value" data-countdown-value>
          {label}
        </span>
        <span className="song-countdown-dots" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <i key={i} className={i <= step ? "on" : ""} />
          ))}
        </span>
      </div>
    </div>
  );
}
