import { useEffect, useMemo, useRef, useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { syncEngine } from "../../engine/SyncEngine";
import { splitSections } from "../../utils/sections";

/**
 * Guided section learning: a small "Section" chip next to Speed / Hands.
 * Tap to pick All or section 1-4; a section loops between its start and end
 * (the engine's A-B loop) and jumps to its start. "All", or tapping the active
 * section again, turns the section loop off.
 */
export function SectionPicker() {
  const doc = useAppStore((s) => s.document);
  const loopStart = useAppStore((s) => s.loopStart);
  const loopEnd = useAppStore((s) => s.loopEnd);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 0 });
  const sections = useMemo(() => (doc ? splitSections(doc) : []), [doc]);
  const docId = doc?.id ?? null;
  const [chosen, setChosen] = useState<{ docId: string | null; index: number } | null>(null);
  // The chosen section only counts while the engine loop still matches it
  const chosenSection =
    chosen && chosen.docId === docId && sections[chosen.index] ? sections[chosen.index] : null;
  const active =
    chosenSection &&
    loopStart !== null &&
    loopEnd !== null &&
    Math.abs(loopStart - chosenSection.start) <= 0.05
      ? chosenSection.index
      : null;

  // The transport row scrolls sideways (overflow), so the menu is fixed to the viewport
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const left = Math.max(4, Math.min(r.left, window.innerWidth - 230));
      if (r.top > window.innerHeight / 2) setPos({ left, bottom: window.innerHeight - r.top + 6 });
      else setPos({ left, top: r.bottom + 6 });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!doc || sections.length < 2) return null;

  const choose = (i: number | null) => {
    const st = useAppStore.getState();
    if (i === null || i === active) {
      st.setLoopPoints(null, null);
      setChosen(null);
    } else {
      const s = sections[i];
      st.setLoopPoints(s.start, s.end);
      syncEngine.startSection(s.start);
      setChosen({ docId, index: i });
    }
    setOpen(false);
  };

  const chip = (on: boolean): React.CSSProperties => ({
    minWidth: 30,
    height: 28,
    padding: "0 8px",
    borderRadius: 999,
    border: "none",
    fontSize: 12,
    fontWeight: 800,
    fontFamily: "inherit",
    cursor: "pointer",
    background: on ? "var(--color-accent)" : "transparent",
    color: on ? "#ffffff" : "var(--color-text)",
  });

  return (
    <div ref={boxRef} className="section-picker" style={{ position: "relative", flexShrink: 0 }}>
      <button
        ref={btnRef}
        type="button"
        data-testid="section-button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Section"
        title="Practise one section in a loop"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 shrink-0"
        style={{
          height: 32,
          padding: "0 9px",
          borderRadius: 7,
          fontSize: 12,
          fontWeight: 800,
          fontFamily: "inherit",
          cursor: "pointer",
          whiteSpace: "nowrap",
          ...(active !== null
            ? {
                background: "var(--color-accent-subtle)",
                color: "var(--color-accent-text)",
                border: "1px solid var(--color-accent-subtle-border)",
              }
            : {
                background: "var(--color-surface-2)",
                color: "var(--color-text)",
                border: "1px solid var(--color-border)",
              }),
        }}
      >
        <span aria-hidden="true">↻</span>
        <span className="section-label">Section</span>
        {active !== null && <span data-testid="section-active">{active + 1}</span>}
      </button>
      {open && (
        <div
          role="group"
          aria-label="Section"
          data-testid="section-menu"
          data-sections={sections.length}
          style={{
            position: "fixed",
            left: pos.left,
            top: pos.top,
            bottom: pos.bottom,
            zIndex: 1500,
            display: "flex",
            gap: 4,
            padding: 5,
            borderRadius: 12,
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
          }}
        >
          <button
            type="button"
            data-testid="section-all"
            aria-pressed={active === null}
            onClick={() => choose(null)}
            style={chip(active === null)}
          >
            All
          </button>
          {sections.map((s) => (
            <button
              key={s.index}
              type="button"
              data-testid={"section-" + (s.index + 1)}
              data-start={s.start.toFixed(3)}
              data-end={s.end.toFixed(3)}
              aria-pressed={active === s.index}
              aria-label={"Section " + (s.index + 1)}
              onClick={() => choose(s.index)}
              style={chip(active === s.index)}
            >
              {s.index + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
