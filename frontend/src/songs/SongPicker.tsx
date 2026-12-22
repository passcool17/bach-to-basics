import { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import {
  BUILTIN_SONGS,
  currentBuiltinSong,
  openBuiltinSong,
  syncBuiltinFromDocument,
} from "./builtinSongs";

/** Two big buttons, song 1 then song 2, shown on the empty practice screen. */
export function BuiltinSongButtons() {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <div
      data-testid="builtin-songs"
      style={{
        display: "flex",
        justifyContent: "center",
        gap: 12,
        flexWrap: window.innerHeight < 520 ? "nowrap" : "wrap",
        width: "100%",
        pointerEvents: "all",
      }}
    >
      {BUILTIN_SONGS.map((song) => (
        <button
          key={song.id}
          disabled={busy !== null}
          onClick={() => {
            setBusy(song.id);
            openBuiltinSong(song)
              .catch((e) =>
                useAppStore.setState({
                  loadError: "Couldn't open " + song.title + ": " + String(e),
                })
              )
              .finally(() => setBusy(null));
          }}
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 4,
            minWidth: 0,
            flex: "1 1 230px",
            maxWidth: 420,
            padding: "14px 18px",
            borderRadius: 14,
            border: "2px solid " + song.rightHand,
            background: "var(--color-surface)",
            color: "var(--color-text)",
            cursor: "pointer",
            fontFamily: "inherit",
            textAlign: "left",
          }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 1,
              color: "var(--color-text-muted)",
            }}
          >
            {`SONG ${song.order}`}
          </span>
          <span style={{ fontSize: 20, fontWeight: 800 }}>{song.title}</span>
          <span style={{ fontSize: 12, color: "var(--color-text-muted)" }}>{song.subtitle}</span>
        </button>
      ))}
    </div>
  );
}

/** Small switcher shown while a built-in song is open: Song 1 · Song 2 · Songs. */
export function SongSwitcher() {
  const doc = useAppStore((s) => s.document);
  useEffect(() => {
    syncBuiltinFromDocument();
  }, [doc]);
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    window.addEventListener("piano-hero-song", f);
    return () => window.removeEventListener("piano-hero-song", f);
  }, []);
  const cur = currentBuiltinSong();
  if (!doc || !cur) return null;
  const next = BUILTIN_SONGS.find((s) => s.order === cur.order + 1);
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
      {BUILTIN_SONGS.map((s) => (
        <button
          key={s.id}
          onClick={() => void openBuiltinSong(s)}
          style={{ ...btn, outline: s.id === cur.id ? "2px solid " + s.rightHand : "none" }}
          title={s.title}
        >
          {s.order}. {s.title}
        </button>
      ))}
      {next && (
        <button
          onClick={() => void openBuiltinSong(next)}
          style={{ ...btn, background: next.rightHand, color: "#111" }}
        >
          {`Next: ${next.title} →`}
        </button>
      )}
      <button
        onClick={() => {
          try {
            localStorage.removeItem("piano-hero-song");
          } catch {
            /* ignore */
          }
          useAppStore.setState({ document: null });
        }}
        style={btn}
      >
        Songs
      </button>
    </div>
  );
}
