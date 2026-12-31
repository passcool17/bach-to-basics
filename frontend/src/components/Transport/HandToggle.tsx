import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "../../store/useAppStore";
import { currentLang } from "../../i18n";

type Hands = "left" | "both" | "right";

/** Big one-tap choice, sharing the same state as every other hand control. */
export function HandToggle({
  place,
}: {
  place: "start" | "home" | "ready" | "pause" | "recommend";
}) {
  const active = useAppStore((s) => s.settings.activeHands);
  const fr = currentLang() === "fr";
  const l = active?.has("left") ?? true;
  const r = active?.has("right") ?? true;
  const current: Hands = l && !r ? "left" : r && !l ? "right" : "both";
  const options: [Hands, string][] = [
    ["left", fr ? "Main gauche" : "Left hand"],
    ["both", fr ? "Deux mains" : "Both hands"],
    ["right", fr ? "Main droite" : "Right hand"],
  ];
  return (
    <div
      className={"hand-toggle hand-toggle-" + place}
      role="group"
      aria-label={fr ? "Choisir les mains" : "Choose hands"}
      data-testid={"hand-toggle-" + place}
    >
      {options.map(([h, label]) => (
        <button
          key={h}
          type="button"
          data-hand={h}
          aria-pressed={current === h}
          onClick={() =>
            useAppStore
              .getState()
              .setActiveHands(new Set<"left" | "right">(h === "both" ? ["left", "right"] : [h]))
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** Before starting and while paused: above the keyboard, never during playback. */
export function PracticeHandPanel() {
  const status = useAppStore((s) => s.status);
  const test = useAppStore((s) => s.testState);
  const visible = (status === "paused" || status === "stopped") && test?.phase !== "running";
  const [bottom, setBottom] = useState(80);

  useLayoutEffect(() => {
    if (!visible) return;
    const kb = document.querySelector("[data-piano-keyboard]");
    const update = () => {
      const r = kb?.getBoundingClientRect();
      const b = r && r.height > 0 ? window.innerHeight - r.top + 10 : 80;
      setBottom((old) => (old === b ? old : b));
    };
    update();
    const ro = new ResizeObserver(update);
    if (kb) ro.observe(kb);
    ro.observe(document.body);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [visible]);

  if (!visible) return null;
  const fr = currentLang() === "fr";
  return createPortal(
    <div className="hand-panel" style={{ bottom }} data-testid="hand-panel">
      <span className="hand-panel-label">
        {status === "paused" ? "Pause" : fr ? "Mains" : "Hands"}
      </span>
      <HandToggle place={status === "paused" ? "pause" : "ready"} />
    </div>,
    document.body
  );
}
