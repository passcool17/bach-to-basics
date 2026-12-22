/**
 * Focus mode's corner pill (Play / Pause, and the way out) and its icons. The
 * mode itself is hooks/useFocusMode.ts.
 */
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../../store/useAppStore";

/** How long the corner pill stays after the last tap / move while playing */
const HIDE_AFTER_MS = 2500;

/**
 * The corner pill in focus mode: Play / Pause, back to start, and back to the
 * full app. While the song plays it fades out after ~2.5 s so nothing sits over
 * the falling notes, and comes back on tap / click / mouse move / key press.
 * It always stays visible while paused or stopped.
 */
export function FocusControls({ onExit }: { onExit: () => void }) {
  const status = useAppStore((s) => s.status);
  const play = useAppStore((s) => s.play);
  const pause = useAppStore((s) => s.pause);
  const playing = status === "playing" || status === "waiting";
  const restart = useAppStore((s) => s.stop);
  const [idle, setIdle] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const arm = () => {
      window.clearTimeout(timer.current);
      setIdle(false);
      if (playing) timer.current = window.setTimeout(() => setIdle(true), HIDE_AFTER_MS);
    };
    arm();
    const evs = ["pointerdown", "pointermove", "mousemove", "touchstart", "keydown"] as const;
    evs.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => {
      window.clearTimeout(timer.current);
      evs.forEach((e) => window.removeEventListener(e, arm));
    };
  }, [playing]);

  const hidden = playing && idle;
  return (
    <div
      role="toolbar"
      aria-label="Full screen mode"
      data-testid="focus-controls"
      data-hidden={hidden ? "true" : "false"}
      className={"focus-controls" + (hidden ? " is-hidden" : "")}
      style={{
        position: "fixed",
        top: 8,
        left: 8,
        zIndex: 60,
        display: "flex",
        gap: 4,
        padding: 4,
        borderRadius: 999,
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        boxShadow: "0 6px 20px rgba(0,0,0,0.22)",
      }}
    >
      <PillButton
        label={playing ? "Pause" : "Play"}
        onClick={() => (playing ? pause() : play())}
        accent
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </PillButton>
      <PillButton label="Back to start" onClick={() => restart()}>
        <svg {...iconProps}>
          <path d="M6 5v14M19 5L9 12l10 7z" fill="currentColor" />
        </svg>
      </PillButton>
      <PillButton label="Exit full screen (Esc)" onClick={onExit}>
        <ExitFocusIcon />
      </PillButton>
    </div>
  );
}

function PillButton({
  label,
  onClick,
  accent,
  children,
}: {
  label: string;
  onClick: () => void;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="touch-hit hit-inner"
      style={{
        width: 40,
        height: 40,
        borderRadius: 999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        border: accent ? "none" : "1px solid var(--color-border)",
        background: accent ? "var(--color-accent)" : "var(--color-surface-2)",
        color: accent ? "var(--color-on-accent)" : "var(--color-text-muted)",
      }}
    >
      {children}
    </button>
  );
}

const iconProps = {
  width: 14,
  height: 14,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

/** Four corners pointing out */
export const FocusIcon = () => (
  <svg {...iconProps}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

/** Four corners pointing in */
const ExitFocusIcon = () => (
  <svg {...iconProps}>
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </svg>
);

const PlayIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M7 4l13 8-13 8z" />
  </svg>
);

const PauseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
  </svg>
);
