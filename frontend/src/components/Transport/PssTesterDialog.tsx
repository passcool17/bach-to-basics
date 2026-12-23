import { useEffect, useState } from "react";
import { Dialog, Buttons, DialogButton } from "../Dialog/Dialog";
import { useAppStore } from "../../store/useAppStore";
import bus from "../../engine/EventBus";
import { syncEngine } from "../../engine/SyncEngine";
import {
  PSS_HIGH,
  PSS_KEYS,
  PSS_LOW,
  isWhiteKey,
  keyName,
  markTested,
  testedCount,
} from "../../utils/pssTester";

/**
 * Guided "Test my PSS-A50": live USB-MIDI status, a 37-key C2-C5 strip that marks
 * every key played (MIDI keyboard, computer keyboard or tap), and the 432 Hz reminder.
 */
export function PssTesterDialog({ onClose }: { onClose: () => void }) {
  const device = useAppStore((s) => s.midiDeviceName);
  const [tested, setTested] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    const onInput = ({ midi }: { midi: number }) => setTested((t) => markTested(t, midi));
    bus.on("input:note:on", onInput as never);
    return () => bus.off("input:note:on", onInput as never);
  }, []);

  const whites: number[] = [];
  const blacks: number[] = [];
  for (let m = PSS_LOW; m <= PSS_HIGH; m++) (isWhiteKey(m) ? whites : blacks).push(m);
  const wi = new Map(whites.map((m, i) => [m, i]));
  const n = whites.length;
  const count = testedCount(tested);

  const tap = (m: number) => {
    setTested((t) => markTested(t, m));
    try {
      syncEngine.playMidi(m, 80);
      window.setTimeout(() => syncEngine.stopMidi(m), 250);
    } catch {
      /* sound is optional */
    }
  };

  const keyStyle = (m: number, black: boolean): React.CSSProperties => {
    const on = tested.has(m);
    return {
      position: "absolute",
      top: 0,
      border: "1px solid " + (black ? "#000" : "#9ca3af"),
      borderRadius: "0 0 4px 4px",
      padding: 0,
      cursor: "pointer",
      background: on ? (black ? "#16a34a" : "#86efac") : black ? "#111827" : "#ffffff",
      color: on ? (black ? "#ffffff" : "#052e16") : black ? "#e5e7eb" : "#374151",
      fontSize: black ? 7 : 8,
      fontWeight: 800,
      display: "flex",
      alignItems: "flex-end",
      justifyContent: "center",
      paddingBottom: 3,
      fontFamily: "inherit",
      height: black ? "60%" : "100%",
      zIndex: black ? 2 : 1,
    };
  };

  return (
    <Dialog title="Test my PSS-A50" onClose={onClose} maxWidth={680}>
      <div data-testid="pss-tester" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          data-testid="pss-status"
          data-connected={device ? "1" : "0"}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
            borderRadius: 8,
            fontWeight: 700,
            background: device ? "#dcfce7" : "#fef3c7",
            color: device ? "#14532d" : "#78350f",
            border: "1px solid " + (device ? "#86efac" : "#fcd34d"),
          }}
        >
          <span aria-hidden="true">{device ? "●" : "○"}</span>
          {device ? (
            <span>{"Connected: " + device}</span>
          ) : (
            <span>
              No MIDI keyboard connected: plug the USB-C → Micro-B cable, turn on the PSS-A50 and
              allow MIDI in the browser.
            </span>
          )}
        </div>

        <div
          data-testid="pss-strip"
          aria-label="37 keys, C2 to C5"
          style={{ position: "relative", width: "100%", height: 96 }}
        >
          {whites.map((m) => (
            <button
              key={m}
              type="button"
              data-pss-key={m}
              data-tested={tested.has(m) ? "1" : "0"}
              aria-label={keyName(m)}
              aria-pressed={tested.has(m)}
              onClick={() => tap(m)}
              style={{
                ...keyStyle(m, false),
                left: ((wi.get(m) ?? 0) * 100) / n + "%",
                width: 100 / n + "%",
              }}
            >
              {tested.has(m) ? "✓" : m % 12 === 0 ? keyName(m) : ""}
            </button>
          ))}
          {blacks.map((m) => {
            const leftWhite = wi.get(m - 1) ?? 0;
            const w = (100 / n) * 0.62;
            return (
              <button
                key={m}
                type="button"
                data-pss-key={m}
                data-tested={tested.has(m) ? "1" : "0"}
                aria-label={keyName(m)}
                aria-pressed={tested.has(m)}
                onClick={() => tap(m)}
                style={{
                  ...keyStyle(m, true),
                  left: ((leftWhite + 1) * 100) / n - w / 2 + "%",
                  width: w + "%",
                }}
              >
                {tested.has(m) ? "✓" : ""}
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <b data-testid="pss-count" style={{ fontVariantNumeric: "tabular-nums" }}>
            {count + " / " + PSS_KEYS + " keys tested"}
          </b>
          <button
            type="button"
            data-testid="pss-reset"
            onClick={() => setTested(new Set())}
            style={{
              padding: "5px 12px",
              borderRadius: 8,
              border: "1px solid var(--color-border)",
              background: "var(--color-surface-2)",
              color: "var(--color-text)",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            Reset
          </button>
          <span style={{ color: "var(--color-text-muted)", fontSize: 12 }}>
            Play each key on the PSS-A50, or tap the keys here.
          </span>
        </div>
        {count === PSS_KEYS && (
          <div data-testid="pss-done" style={{ fontWeight: 800, color: "#15803d" }}>
            All 37 keys work!
          </div>
        )}

        <div
          data-testid="pss-tuning"
          style={{
            padding: "8px 10px",
            borderRadius: 8,
            background: "var(--color-surface-2)",
            border: "1px solid var(--color-border)",
            fontWeight: 700,
          }}
        >
          PSS-A50 tuning: Function → Tuning → 432.0 Hz
        </div>
      </div>
      <Buttons>
        <DialogButton onClick={onClose}>Close</DialogButton>
      </Buttons>
    </Dialog>
  );
}
