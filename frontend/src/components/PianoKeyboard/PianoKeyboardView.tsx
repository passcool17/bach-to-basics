import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import bus from "../../engine/EventBus";
import { PianoKeyboard } from "./PianoKeyboard";
import { useAppStore, COLOR_PRESET_VALUES } from "../../store/useAppStore";
import { syncEngine } from "../../engine/SyncEngine";
import type { NoteEvent } from "@bach-to-basics/shared";
import {
  capShortLandscapeKeyboard,
  fitKeyboardToVisible,
  keyboardHeightForView,
  visibleKeyboardSpace,
} from "../../utils/keyboardSize";
import { computeFingerCues, cueSignature } from "../../utils/fingerCues";
import { pitchPaletteFor } from "../../utils/pitchColors";
import { computerKeyLabels, normalizeOctaveShift } from "../../utils/computerKeyboard";
import { glowSignature, upcomingKeys } from "../../utils/nextKeyGlow";

export function PianoKeyboardView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const kbRef = useRef<PianoKeyboard | null>(null);
  /** Flips true once PixiJS has finished drawing the keys; we fade the canvas in
   *  and the skeleton out at that point. Avoids the brief "black bar" flash. */
  const [pianoReady, setPianoReady] = useState(false);
  const layoutMode = useAppStore((s) => s.settings.layoutMode);
  const kbHeight = (w: number) =>
    capShortLandscapeKeyboard(
      keyboardHeightForView(w, window.innerHeight, useAppStore.getState().settings.layoutMode),
      window.innerHeight,
      window.innerWidth,
      useAppStore.getState().settings.layoutMode,
      !!document.fullscreenElement || !!document.querySelector(".is-fullscreen")
    );
  /** Desired height, lowered to the space really visible above the playback bar. */
  const fitHeight = (w: number) => {
    const desired = kbHeight(w);
    const el = containerRef.current;
    return el ? fitKeyboardToVisible(desired, visibleKeyboardSpace(el)) : desired;
  };
  const [height, setHeight] = useState(() => kbHeight(window.innerWidth));
  const { settings } = useAppStore();
  const doc = useAppStore((s) => s.document);

  // ── Finger cues: badges on the keys of the notes sounding now and of each
  //    hand's next notes. Recomputed on every playback tick, but the keyboard
  //    is only touched when the set of badges actually changes.
  const cueInputs = useRef({
    notes: [] as NoteEvent[],
    transpose: 0,
    activeHands: new Set<"left" | "right">(["left", "right"]),
    enabled: false,
  });
  const cueTime = useRef(0);
  // null = unknown, so the next update always repaints (even with no badges)
  const cueSig = useRef<string | null>(null);
  // Next key glow (Settings option, off by default): upcoming keys ~0.5 s ahead
  const glowOn = useRef(false);
  const glowSig = useRef<string | null>(null);
  const updateGlow = useCallback(() => {
    const kb = kbRef.current;
    if (!kb) return;
    const i = cueInputs.current;
    const next = glowOn.current
      ? upcomingKeys(i.notes, cueTime.current, {
          transpose: i.transpose,
          activeHands: i.activeHands,
        })
      : new Map<number, "left" | "right" | "unknown">();
    const sig = glowSignature(next);
    if (sig === glowSig.current) return;
    glowSig.current = sig;
    kb.setNextGlow(next);
  }, []);

  const updateCues = useCallback(() => {
    const kb = kbRef.current;
    if (!kb) return;
    const i = cueInputs.current;
    const cues = i.enabled
      ? computeFingerCues(i.notes, cueTime.current, {
          transpose: i.transpose,
          activeHands: i.activeHands,
        })
      : new Map();
    const sig = cueSignature(cues);
    if (sig === cueSig.current) return;
    cueSig.current = sig;
    kb.setFingerCues(cues);
  }, []);

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;

    const themeColors =
      settings.colorTheme === "custom"
        ? settings.customColors
        : COLOR_PRESET_VALUES[settings.colorTheme];

    const kb = new PianoKeyboard(canvasRef.current, {
      width,
      height: fitHeight(width),
      noteLabelMode: settings.noteLabelMode,
      pianoTheme: settings.pianoTheme,
      showFingering: settings.showFingering,
      showHandColors: settings.showHandColors,
      useFlats: settings.useFlats,
      customColors: themeColors,
      pitchPalette: pitchPaletteFor(settings),
      computerLabels: settings.computerKeyboard
        ? computerKeyLabels(normalizeOctaveShift(settings.computerKeyboardOctave))
        : null,
      stickers: settings.keyStickers !== false,
      onKeyPress: (midi, timeStamp) => {
        // playMidi loads audio if needed, plays sound, and emits input:note:on
        syncEngine.playMidi(midi, 90, { timeStamp });
      },
      onKeyRelease: (midi) => {
        syncEngine.stopMidi(midi);
      },
    });
    kbRef.current = kb;
    // init() is async (awaits PIXI.Application.init() internally).
    // Flip the ready flag once it resolves so the skeleton can fade out.
    kb.init(canvasRef.current).then(() => {
      setPianoReady(true);
      updateCues();
    });

    const onNoteOn = (note: NoteEvent) => kb.noteOn(note, "playback");
    const onNoteOff = (note: NoteEvent) => kb.noteOff(note, "playback");
    const onInputOn = ({ midi }: { midi: number; velocity: number }) => kb.inputNoteOn(midi);
    const onInputOff = ({ midi }: { midi: number }) => kb.inputNoteOff(midi);
    const onStateChange = ({ status }: { status: string; seconds: number }) => {
      if (status === "stopped") {
        kb.reset();
        glowSig.current = null; // reset repaints every key: re-apply the glow
        updateGlow();
      }
    };
    const onSeek = () => {
      kb.reset();
      glowSig.current = null;
      updateGlow();
    };
    const onPreview = ({
      midi,
      hand,
    }: {
      midi: number | null;
      hand: "left" | "right" | "unknown" | null;
    }) => kb.setPreview(midi === null ? null : midi + cueInputs.current.transpose, hand);
    const onTick = ({ seconds }: { seconds: number }) => {
      cueTime.current = seconds;
      updateCues();
      updateGlow();
    };

    bus.on("note:on", onNoteOn as never);
    bus.on("note:off", onNoteOff as never);
    bus.on("input:note:on", onInputOn as never);
    bus.on("input:note:off", onInputOff as never);
    bus.on("transport:stateChange", onStateChange as never);
    bus.on("transport:seek", onSeek as never);
    bus.on("transport:tick", onTick as never);
    bus.on("preview:note", onPreview as never);

    const applyFit = () => {
      const w = container.clientWidth;
      if (w <= 0) return;
      const h = fitHeight(w);
      setHeight(h);
      kbRef.current?.resize(w, h);
    };
    const ro = new ResizeObserver(applyFit);
    ro.observe(container);
    // The parent column ends at the playback bar: its height is the real space.
    if (container.parentElement) ro.observe(container.parentElement);
    window.addEventListener("resize", applyFit);
    window.addEventListener("orientationchange", applyFit);
    // Layout can settle after mount (fonts, bars): fit once more shortly after.
    const fitTimer = window.setTimeout(applyFit, 300);
    applyFit();

    return () => {
      bus.off("note:on", onNoteOn as never);
      bus.off("note:off", onNoteOff as never);
      bus.off("input:note:on", onInputOn as never);
      bus.off("input:note:off", onInputOff as never);
      bus.off("transport:stateChange", onStateChange as never);
      bus.off("transport:seek", onSeek as never);
      bus.off("transport:tick", onTick as never);
      bus.off("preview:note", onPreview as never);
      ro.disconnect();
      window.removeEventListener("resize", applyFit);
      window.removeEventListener("orientationchange", applyFit);
      window.clearTimeout(fitTimer);
      kb.destroy();
      kbRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cueInputs.current = {
      notes: doc?.notes ?? [],
      transpose: settings.transposeSemitones,
      activeHands: settings.activeHands,
      enabled: settings.showFingering,
    };
    cueSig.current = null; // force a refresh
    updateCues();
    updateGlow();
  }, [
    doc,
    settings.transposeSemitones,
    settings.activeHands,
    settings.showFingering,
    updateCues,
    updateGlow,
  ]);
  const nextKeyGlow = settings.nextKeyGlow;
  useEffect(() => {
    glowOn.current = !!nextKeyGlow;
    glowSig.current = null;
    updateGlow();
    const el = containerRef.current;
    if (el) {
      if (nextKeyGlow) el.dataset.nextKeyGlow = "on";
      else delete el.dataset.nextKeyGlow;
    }
  }, [nextKeyGlow, updateGlow]);

  // Compact keyboard in the sheet view on short landscape screens
  useEffect(() => {
    const apply = () => {
      const w = containerRef.current?.clientWidth ?? 0;
      if (w <= 0) return;
      const h = fitHeight(w);
      setHeight(h);
      kbRef.current?.resize(w, h);
    };
    apply();
    window.addEventListener("resize", apply);
    return () => window.removeEventListener("resize", apply);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutMode]);

  const pitchPalette = pitchPaletteFor(settings);
  const keyStickers = settings.keyStickers !== false;
  useEffect(() => {
    const kb = kbRef.current;
    if (!kb) return;
    kb.setOptions({ stickers: keyStickers });
    const el = containerRef.current;
    if (el) el.dataset.stickers = JSON.stringify(kb.stickerReport());
  }, [keyStickers, pianoReady, height]);
  useEffect(() => {
    // Layout can settle after the first draw: refresh the report shortly after
    const t = window.setTimeout(() => {
      const kb = kbRef.current;
      const el = containerRef.current;
      if (kb && el) el.dataset.stickers = JSON.stringify(kb.stickerReport());
    }, 400);
    return () => window.clearTimeout(t);
  }, [keyStickers, pianoReady, height]);

  const computerLabels = useMemo(
    () =>
      settings.computerKeyboard
        ? computerKeyLabels(normalizeOctaveShift(settings.computerKeyboardOctave))
        : null,
    [settings.computerKeyboard, settings.computerKeyboardOctave]
  );
  useEffect(() => {
    kbRef.current?.setOptions({ computerLabels });
    const el = containerRef.current;
    if (el) {
      if (computerLabels)
        el.dataset.computerKeys = [...computerLabels].map(([m, l]) => m + ":" + l).join(",");
      else delete el.dataset.computerKeys;
    }
  }, [computerLabels]);
  useEffect(() => {
    kbRef.current?.setOptions({
      noteLabelMode: settings.noteLabelMode,
      pianoTheme: settings.pianoTheme,
      showFingering: settings.showFingering,
      showHandColors: settings.showHandColors,
      useFlats: settings.useFlats,
      customColors:
        settings.colorTheme === "custom"
          ? settings.customColors
          : COLOR_PRESET_VALUES[settings.colorTheme],
      pitchPalette,
    });
  }, [
    pitchPalette,
    settings.noteLabelMode,
    settings.pianoTheme,
    settings.showFingering,
    settings.showHandColors,
    settings.useFlats,
    settings.colorTheme,
    settings.customColors,
  ]);

  return (
    <div
      ref={containerRef}
      data-piano-keyboard
      className="w-full"
      style={{
        height,
        // Dark keybed: shows through key gaps and as the pressed-key hinge -
        // matches the look of a real piano's wooden frame regardless of app theme.
        background: "#0d0d10",
        flexShrink: 0,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Skeleton: matches the falling-notes pane above so the piano slot looks
          like one continuous panel until PixiJS finishes drawing the keys.
          We replicate the falling-notes background EXACTLY (base color + the same
          purple radial gradient), but mirror the gradient anchor to `50% 0%` so the
          brightest tint is at the TOP of the skeleton - meeting the brightest tint
          at the BOTTOM of the falling-notes pane. Result: no color seam at the boundary.
          Note: only this overlay's color matches the falling-notes pane - the piano
          container's `#0d0d10` background (the dark "wooden frame" that shows through
          key gaps after init) is intentionally NOT changed. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at 50% 0%, var(--color-accent-wash) 0%, transparent 65%), " +
            (settings.theme === "dark" ? "#141428" : "#eef1fa"),
          opacity: pianoReady ? 0 : 1,
          transition: "opacity 0.2s ease-out",
          pointerEvents: "none",
        }}
      />
      <canvas
        ref={canvasRef}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          position: "relative",
          opacity: pianoReady ? 1 : 0,
          transition: "opacity 0.15s ease-in",
        }}
      />
    </div>
  );
}
