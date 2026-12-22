/**
 * Home level filter, star / streak / daily-goal pills, and the small star and
 * crown marks used on the song cards and the victory screen. EN + FR.
 */
import { BUILTIN_SONGS, type Difficulty } from "../../songs/builtinSongs";
import {
  MAX_STARS_PER_SONG,
  celebratedTiers,
  dailyProgress,
  readRecords,
  totalStars,
} from "../../utils/motivation";
import { motivationText } from "./text";

export type LevelFilter = "all" | Difficulty;

export function Stars({ count, size }: { count: number; size?: number }) {
  return (
    <span
      className="song-stars"
      role="img"
      aria-label={count + " / " + MAX_STARS_PER_SONG + " ★"}
      data-stars={count}
      style={{ fontSize: size, letterSpacing: 1, lineHeight: 1 }}
    >
      {Array.from({ length: MAX_STARS_PER_SONG }, (_, i) => (
        <span key={i} aria-hidden="true" className={i < count ? "star on" : "star"}>
          ★
        </span>
      ))}
    </span>
  );
}

export function Crown({ size = 14 }: { size?: number }) {
  return (
    <svg
      className="song-crown"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={motivationText().crown}
    >
      <path
        d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5L3 7z"
        fill="#f2c21b"
        stroke="#7a5200"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HomeBar({
  filter,
  onFilter,
}: {
  filter: LevelFilter;
  onFilter: (f: LevelFilter) => void;
}) {
  const t = motivationText();
  const done = celebratedTiers();
  const stars = totalStars(
    BUILTIN_SONGS.map((s) => s.id),
    readRecords()
  );
  const daily = dailyProgress();
  const levels: LevelFilter[] = ["all", "very-easy", "easy", "intermediate"];
  return (
    <div className="home-bar" data-testid="home-bar">
      <div className="level-filter" role="group" aria-label={t.filter}>
        {levels.map((level) => {
          const count = BUILTIN_SONGS.filter(
            (s) => level === "all" || s.difficulty === level
          ).length;
          const complete = level !== "all" && done.includes(level);
          return (
            <button
              key={level}
              type="button"
              data-level-filter={level}
              aria-pressed={filter === level}
              onClick={() => onFilter(level)}
            >
              {t[level]}
              <span className="count">{count}</span>
              {complete && (
                <span className="tier-badge" role="img" aria-label={t.done} title={t.done}>
                  ✓
                </span>
              )}
            </button>
          );
        })}
      </div>
      {/* More songs below: small hint between the level filter and the stats, in the
          bar's free space, so it never covers a song card (it used to float over the
          bottom of the first row on phone landscape). Hidden once the bottom is reached. */}
      <div
        className="home-more-fade"
        aria-hidden="true"
        data-testid="home-more"
        style={{ display: "none" }}
      >
        <span className="home-more-pill">
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
          More songs
        </span>
      </div>
      <div className="home-stats">
        <span data-testid="star-total" title={t.stars}>
          <b aria-hidden="true">★</b> {stars} / {BUILTIN_SONGS.length * MAX_STARS_PER_SONG}
        </span>
        <span data-testid="streak" title={t.streak}>
          🔥 {t.day(daily.streak)}
        </span>
        <span data-testid="daily-goal" title={t.goal} data-met={daily.today >= daily.goal}>
          {Math.min(daily.today, daily.goal)}/{daily.goal} {t.today}
        </span>
      </div>
    </div>
  );
}
