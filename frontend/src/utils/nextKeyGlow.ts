/**
 * "Next key glow": keys of the notes coming in the next ~0.5 s, with their hand,
 * so a beginner sees the upcoming key softly lit before the note lands.
 */
export const GLOW_LEAD_S = 0.5;

export interface GlowNote {
  midi: number;
  startSeconds: number;
  hand: "left" | "right" | "unknown";
}

export function upcomingKeys(
  notes: readonly GlowNote[],
  now: number,
  opts: {
    lead?: number;
    transpose?: number;
    activeHands?: ReadonlySet<"left" | "right"> | null;
  } = {}
): Map<number, "left" | "right" | "unknown"> {
  const lead = opts.lead ?? GLOW_LEAD_S;
  const transpose = opts.transpose ?? 0;
  const out = new Map<number, "left" | "right" | "unknown">();
  for (const n of notes) {
    const dt = n.startSeconds - now;
    if (dt <= 0.001) continue;
    if (dt > lead) {
      // notes are sorted by start: stop once past the window (keep going a bit for chords)
      if (n.startSeconds - now > lead + 2) break;
      continue;
    }
    if (opts.activeHands && n.hand !== "unknown" && !opts.activeHands.has(n.hand)) continue;
    const midi = n.midi + transpose;
    if (!out.has(midi)) out.set(midi, n.hand);
  }
  return out;
}

export function glowSignature(m: ReadonlyMap<number, string>): string {
  return [...m].map(([k, v]) => k + v[0]).join(",");
}
