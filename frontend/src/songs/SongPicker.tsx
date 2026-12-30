import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "../store/useAppStore";
import {
  BUILTIN_SONGS,
  WARMUP_SONGS,
  songCardCredit,
  DIFFICULTY_LABEL,
  currentBuiltinSong,
  openBuiltinSong,
  syncBuiltinFromDocument,
  type BuiltinSong,
  type Difficulty,
} from "./builtinSongs";
import { Crown, HomeBar, Stars, type LevelFilter } from "../components/Motivation/Motivation";
import { readRecords } from "../utils/motivation";
import { currentLang } from "../i18n";
import { PROFILE_EVENT } from "../utils/profiles";

const FILTER_KEY = "piano-hero-level";
function readFilter(): LevelFilter {
  try {
    const v = localStorage.getItem(FILTER_KEY);
    return v === "very-easy" || v === "easy" || v === "intermediate" || v === "warmup" ? v : "all";
  } catch {
    return "all";
  }
}

/** High-contrast difficulty pill: dark text on a light tinted background (same colours in dark and light themes). */
const LEVEL_STYLE: Record<Difficulty, { bg: string; fg: string; border: string }> = {
  "very-easy": { bg: "#dcfce7", fg: "#14532d", border: "#86efac" },
  easy: { bg: "#fef3c7", fg: "#78350f", border: "#fcd34d" },
  intermediate: { bg: "#ffe4e6", fg: "#881337", border: "#fda4af" },
};

export function DifficultyPill({ level, small }: { level: Difficulty; small?: boolean }) {
  const c = LEVEL_STYLE[level];
  return (
    <span
      className="difficulty-pill"
      data-level={level}
      style={{
        display: "inline-block",
        flexShrink: 0,
        padding: small ? "0 5px" : "1px 6px",
        borderRadius: 999,
        background: c.bg,
        color: c.fg,
        border: "1px solid " + c.border,
        fontSize: small ? 10 : 10,
        fontWeight: 800,
        lineHeight: 1.5,
        letterSpacing: 0.2,
        whiteSpace: "nowrap",
      }}
    >
      {DIFFICULTY_LABEL[level]}
    </span>
  );
}

function open(song: BuiltinSong, setBusy: (id: string | null) => void) {
  setBusy(song.id);
  openBuiltinSong(song)
    .catch((e) =>
      useAppStore.setState({ loadError: "Couldn't open " + song.title + ": " + String(e) })
    )
    .finally(() => setBusy(null));
}

/** The built-in songs on the empty practice screen: level filter and a scrollable grid. */
export function BuiltinSongButtons({ onPicked }: { onPicked?: () => void } = {}) {
  const [busy, setBusy] = useState<string | null>(null);
  // More songs below: the home screen (the scroll container around this grid) shows a
  // soft fade and a small "More songs" hint until the player reaches the bottom.
  const gridRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<LevelFilter>(readFilter);
  const [, setProfileTick] = useState(0);
  useEffect(() => {
    const f = () => setProfileTick((n) => n + 1);
    window.addEventListener(PROFILE_EVENT, f);
    return () => window.removeEventListener(PROFILE_EVENT, f);
  }, []); // re-read the records of the newly chosen profile
  const records = readRecords();
  const pickFilter = (f: LevelFilter) => {
    setFilter(f);
    try {
      localStorage.setItem(FILTER_KEY, f);
    } catch {
      /* ignore */
    }
    const sc = gridRef.current?.closest<HTMLElement>("[data-home-scroll]");
    if (sc) sc.scrollTop = 0;
  };
  useEffect(() => {
    const grid = gridRef.current;
    const sc = grid?.closest<HTMLElement>("[data-home-scroll]");
    if (!grid || !sc) return;
    let hint = sc.parentElement?.querySelector<HTMLElement>("[data-testid='home-more']") ?? null;
    const update = () => {
      const m = sc.scrollTop + sc.clientHeight < sc.scrollHeight - 8;
      if (hint) hint.style.display = m ? "flex" : "none";
    };
    update();
    sc.addEventListener("scroll", update, { passive: true });
    // Apply hint changes after the observer cycle: hiding it resizes the picker.
    let frame = 0;
    const ro = new ResizeObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    });
    ro.observe(sc);
    ro.observe(grid);
    window.addEventListener("resize", update);
    return () => {
      sc.removeEventListener("scroll", update);
      ro.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      hint = null;
    };
  }, []);
  return (
    <>
      <HomeBar filter={filter} onFilter={pickFilter} />
      <div
        ref={gridRef}
        data-testid="builtin-songs"
        className="builtin-songs"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(124px, 1fr))",
          gap: 8,
          width: "100%",
          maxWidth: 980,
          pointerEvents: "all",
        }}
      >
        {(filter === "warmup"
          ? WARMUP_SONGS
          : BUILTIN_SONGS.filter((s) => filter === "all" || s.difficulty === filter)
        ).map((song) => (
          <button
            key={song.id}
            data-song-id={song.id}
            disabled={busy !== null}
            onClick={() => {
              onPicked?.();
              open(song, setBusy);
            }}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: 1,
              minWidth: 0,
              padding: "6px 10px",
              borderRadius: 10,
              border: "2px solid " + (song.order <= 2 ? song.rightHand : "var(--color-border)"),
              background: "var(--color-surface)",
              color: "var(--color-text)",
              cursor: "pointer",
              fontFamily: "inherit",
              textAlign: "left",
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: 0.4,
                color: "var(--color-text-muted)",
                whiteSpace: "nowrap",
                maxWidth: "100%",
                overflow: "hidden",
                textOverflow: "clip",
              }}
              title={songCardCredit(song)}
            >
              {songCardCredit(song)}
            </span>
            <span
              style={{
                fontSize: 14,
                fontWeight: 800,
                lineHeight: 1.15,
                maxWidth: "100%",
                overflowWrap: "anywhere",
                hyphens: "manual",
              }}
              title={song.title}
            >
              {song.title}
            </span>
            <span className="song-card-meta">
              <DifficultyPill level={song.difficulty} />
              <span className="song-card-stars">
                <Stars count={records[song.id]?.stars ?? 0} size={13} />
                {records[song.id]?.crown && <Crown />}
              </span>
            </span>
            {records[song.id] && (
              <span className="song-card-best">
                {(currentLang() === "fr" ? "Record " : "Best ") +
                  records[song.id].score.toLocaleString(currentLang() === "fr" ? "fr-CA" : "en-CA")}
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  );
}

/** Shown on every launch. Closing it leaves the current play view as it is. */
export function StartSongPicker({ onClose }: { onClose: () => void }) {
  const fr = currentLang() === "fr";
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  const title = fr ? "Chansons" : "Songs";
  return createPortal(
    <div
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2500,
        background: "rgba(0,0,0,0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 10,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="start-song-picker"
        style={{
          width: "100%",
          maxWidth: 1120,
          maxHeight: "100%",
          display: "flex",
          flexDirection: "column",
          background: "var(--color-bg, var(--color-surface))",
          color: "var(--color-text)",
          border: "1px solid var(--color-border)",
          borderRadius: 14,
          boxShadow: "0 16px 48px rgba(0,0,0,0.45)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 8px 4px 16px",
            flexShrink: 0,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Songs</h2>
          <button
            type="button"
            data-testid="start-song-picker-close"
            aria-label="Close"
            title="Close"
            onClick={onClose}
            style={{
              width: 44,
              height: 44,
              border: "none",
              background: "transparent",
              color: "var(--color-text)",
              fontSize: 22,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
        <div
          data-home-scroll=""
          data-short-screen={window.innerHeight < 520 ? "1" : undefined}
          style={{
            overflowY: "auto",
            overscrollBehavior: "contain",
            padding: window.innerHeight < 520 ? "0 8px 8px" : "0 12px 12px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 8,
          }}
        >
          <BuiltinSongButtons onPicked={onClose} />
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Compact switcher while a built-in song is open: current song (opens the list) · Next · Songs. */
export function SongSwitcher() {
  const doc = useAppStore((s) => s.document);
  useEffect(() => {
    syncBuiltinFromDocument();
  }, [doc]);
  const [, force] = useState(0);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    window.addEventListener("piano-hero-song", f);
    return () => window.removeEventListener("piano-hero-song", f);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menu]);
  const cur = currentBuiltinSong();
  if (!doc || !cur) return null;
  const next =
    BUILTIN_SONGS.find((s) => s.order === cur.order + 1) ??
    (cur.order === BUILTIN_SONGS.length ? BUILTIN_SONGS[0] : undefined);
  const btn: React.CSSProperties = {
    padding: "6px 10px",
    borderRadius: 999,
    border: "1px solid var(--color-border)",
    background: "var(--color-surface)",
    color: "var(--color-text)",
    fontSize: 12,
    fontWeight: 700,
    fontFamily: "inherit",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };
  return (
    <div
      data-testid="song-switcher"
      style={{
        position: "absolute",
        top: 8,
        right: 8,
        zIndex: 20,
        display: "flex",
        gap: 6,
        alignItems: "center",
      }}
    >
      <button
        data-testid="song-menu-button"
        aria-haspopup="menu"
        aria-expanded={menu}
        onClick={() => setMenu((m) => !m)}
        style={{
          ...btn,
          outline: "2px solid " + cur.rightHand,
          maxWidth: 226,
          ...((cur.order + ". " + cur.title).length > 24
            ? {
                // Long titles wrap onto two lines instead of being cut
                whiteSpace: "normal" as const,
                fontSize: 11,
                lineHeight: 1.15,
                padding: "3px 10px",
                borderRadius: 14,
                textAlign: "center" as const,
                textWrap: "balance" as const,
              }
            : {}),
        }}
        title={cur.title}
      >
        {cur.order + ". " + cur.title + " ▾"}
      </button>
      {next && (
        <button
          onClick={() => void openBuiltinSong(next)}
          style={{ ...btn, background: next.rightHand, color: "#111" }}
          title={"Next: " + next.title}
        >
          {"Next →"}
        </button>
      )}
      <button
        onClick={() => {
          try {
            localStorage.removeItem("piano-hero-song");
          } catch {
            /* ignore */
          }
          useAppStore.getState().stop();
          useAppStore.setState({ document: null });
        }}
        style={btn}
      >
        Songs
      </button>
      {menu && (
        <>
          <div
            onClick={() => setMenu(false)}
            style={{ position: "fixed", inset: 0, zIndex: 29, background: "transparent" }}
          />
          <div
            role="menu"
            data-testid="song-menu"
            style={{
              position: "absolute",
              top: "calc(100% + 6px)",
              right: 0,
              zIndex: 30,
              width: 270,
              maxHeight: "min(70vh, 330px)",
              overflowY: "auto",
              padding: 6,
              borderRadius: 12,
              border: "1px solid var(--color-border)",
              background: "var(--color-surface)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
              display: "flex",
              flexDirection: "column",
              gap: 2,
            }}
          >
            {BUILTIN_SONGS.map((s) => (
              <button
                key={s.id}
                role="menuitem"
                data-song-id={s.id}
                onClick={() => {
                  setMenu(false);
                  if (s.id !== cur.id) void openBuiltinSong(s);
                }}
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "baseline",
                  textAlign: "left",
                  padding: "7px 8px",
                  borderRadius: 8,
                  border: "none",
                  background:
                    s.id === cur.id
                      ? "color-mix(in srgb, " + s.rightHand + " 28%, transparent)"
                      : "transparent",
                  color: "var(--color-text)",
                  fontFamily: "inherit",
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >
                <span style={{ width: 18, fontWeight: 700, color: "var(--color-text-muted)" }}>
                  {s.order}
                </span>
                <span style={{ fontWeight: 700, flex: 1, minWidth: 0 }}>{s.title}</span>
                <span
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 2,
                    flexShrink: 0,
                  }}
                >
                  <DifficultyPill level={s.difficulty} small />
                  {s.composer && (
                    <span
                      style={{
                        fontSize: 10,
                        color: "var(--color-text-muted)",
                        maxWidth: 110,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {s.composer}
                    </span>
                  )}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
