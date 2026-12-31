import { useEffect, useRef, useMemo } from "react";
import bus from "../../engine/EventBus";
import { syncEngine } from "../../engine/SyncEngine";
import { FallingNotesRenderer } from "./FallingNotesRenderer";
import { useAppStore } from "../../store/useAppStore";
import { computeMeasureSeconds, computeBeatSeconds } from "@bach-to-basics/shared";
import type { NoteEvent } from "@bach-to-basics/shared";
import { pitchPaletteFor } from "../../utils/pitchColors";
import { SkyBackdrop } from "./SkyBackdrop";
import { StageBackdrop } from "./StageBackdrop";
import { applyLiveSkyToDocument } from "../../hooks/useSkyWeather";

// Set before the Pixi renderer initializes, so it starts transparent.
if (typeof document !== "undefined" && useAppStore.getState().settings.liveSky !== false)
  applyLiveSkyToDocument(true);

// Playing, or held by Wait mode until the right keys are pressed
const running = (status: string) => status === "playing" || status === "waiting";

export function FallingNotesView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<FallingNotesRenderer | null>(null);
  const lastSecondsRef = useRef(useAppStore.getState().currentSeconds);
  const showStillRef = useRef<(() => void) | null>(null);
  const { settings, document: doc, seek } = useAppStore();

  const measureStarts = useMemo(
    () =>
      doc
        ? computeMeasureSeconds(doc.timeSignatures, doc.tempoMap, doc.ppq, doc.totalDuration)
        : [],
    [doc]
  );

  const beatStarts = useMemo(
    () =>
      doc ? computeBeatSeconds(doc.timeSignatures, doc.tempoMap, doc.ppq, doc.totalDuration) : [],
    [doc]
  );

  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 400;

    const renderer = new FallingNotesRenderer({
      width,
      height,
      viewportSeconds: settings.viewportSeconds,
      fallingNotesLabelMode: settings.fallingNotesLabelMode,
      showFingering: settings.showFingering && settings.showFingeringOnNotes,
      showHandColors: settings.showHandColors,
      useFlats: settings.useFlats,
      noteFilter: settings.noteFilter,
      colorTheme: settings.colorTheme,
      customColors: settings.customColors,
      pitchPalette: pitchPaletteFor(settings),
      showGrid: settings.showGrid,
      showMeasureNums: settings.showMeasureNums,
      measureStarts,
      impactStyle: settings.impactStyle,
      minNoteHeight: settings.minNoteHeight,
      noteCornerRadius: settings.noteCornerRadius,
      showBeatLines: settings.showBeatLines,
      beatStarts,
      showSustainPedal: settings.showSustainPedal,
      sustainRanges: doc?.sustainRanges,
      showNoteOutline: settings.showNoteOutline,
      showSustainedNotes: settings.showSustainedNotes,
      darkMode: settings.theme === "dark",
    });
    rendererRef.current = renderer;
    let alive = true;
    void renderer.init(canvasRef.current).then(() => {
      if (!alive) return;
      if (syncEngine.leadInSeconds !== null) drawLead();
      else if (!running(useAppStore.getState().status)) showStill(lastSecondsRef.current);
    });

    // The countdown is also the lead-in: a visual clock runs before the start
    // position, so every note enters from the top of the highway.
    let leadFrom: number | null = null;
    let leadFrame: number | null = null;
    let leadId = -1;
    let leadIndex = 0;

    const drawLeadNotes = (seconds: number) => {
      const { document: d, settings: st } = useAppStore.getState();
      if (!d || leadFrom === null) return;
      const shift = st.transposeSemitones;
      const until = seconds + st.viewportSeconds;
      while (
        leadIndex < d.notes.length &&
        (d.notes[leadIndex].startSeconds < leadFrom || d.notes[leadIndex].startSeconds < seconds - 1)
      ) {
        // Keep long notes that are still sounding (or about to be redrawn after a resize)
        const old = d.notes[leadIndex];
        if (old.startSeconds >= leadFrom && old.endSeconds >= seconds - 1) break;
        leadIndex++;
      }
      for (let i = leadIndex; i < d.notes.length; i++) {
        const n = d.notes[i];
        if (n.startSeconds > until) break;
        if (n.startSeconds < leadFrom) continue;
        if (renderer.hasNote(n.id)) continue;
        if (n.startSeconds < seconds - 1) continue;
        renderer.addNote(
          shift ? { ...n, midi: Math.max(21, Math.min(108, n.midi + shift)) } : n,
          seconds
        );
      }
    };
    const stopLeadFrame = () => {
      if (leadFrame !== null) cancelAnimationFrame(leadFrame);
      leadFrame = null;
    };
    const drawLead = () => {
      const seconds = syncEngine.leadInSeconds;
      if (seconds === null) return;
      lastSecondsRef.current = seconds;
      drawLeadNotes(seconds);
      renderer.tick(seconds);
      container.dataset.leadIn = "countdown";
    };
    const animateLead = () => {
      leadFrame = null;
      if (syncEngine.leadInSeconds === null) return;
      drawLead();
      leadFrame = requestAnimationFrame(animateLead);
    };
    syncEngine.setFallWindow(() => {
      const h = renderer.highwayHeight;
      const v = useAppStore.getState().settings.viewportSeconds;
      return h > 4 ? (v * (h - 4)) / h + 0.05 : v;
    });

    const onUpcoming = (note: NoteEvent) => renderer.addNote(note, lastSecondsRef.current);
    const onTick = ({ seconds }: { seconds: number; tick: number }) => {
      if (syncEngine.leadInSeconds !== null) {
        drawLead();
        return;
      }
      lastSecondsRef.current = seconds;
      if (leadFrom !== null && useAppStore.getState().status === "playing") drawLeadNotes(seconds);
      renderer.tick(seconds);
    };
    // Not playing (stopped, paused, after a seek): a still frame of the notes
    // coming up from there, so the stage isn't empty. Playback only sends the
    // notes as they get near, and adds no copy of one already on the stage.
    // `status`: the one just announced, when the store may not have it yet
    const showStill = (seconds: number, status = useAppStore.getState().status) => {
      if (syncEngine.leadInSeconds !== null) {
        drawLead();
        return;
      }
      const { document: d, settings: s } = useAppStore.getState();
      renderer.reset();
      lastSecondsRef.current = seconds;
      if (!d || running(status)) return;
      const until = seconds + s.viewportSeconds;
      const shift = s.transposeSemitones;
      const notes = d.notes
        .filter((n) => n.startSeconds <= until && n.endSeconds >= seconds - 1)
        .map((n) => (shift ? { ...n, midi: Math.max(21, Math.min(108, n.midi + shift)) } : n));
      renderer.showStill(notes, seconds);
    };
    showStillRef.current = () => showStill(lastSecondsRef.current);

    let prevStatus = "stopped";
    const onStateChange = ({ status, seconds }: { status: string; seconds: number }) => {
      // Paused too: the same frame, without effects frozen mid-way
      if (status === "paused") delete container.dataset.leadIn;
      if (status === "paused" && leadFrom !== null && lastSecondsRef.current < leadFrom) {
        stopLeadFrame();
        renderer.tick(lastSecondsRef.current);
      } else if (status === "stopped" || status === "paused") {
        stopLeadFrame();
        if (status === "stopped") {
          leadFrom = null;
          delete container.dataset.leadIn;
        }
        showStill(seconds, status);
      }
      if (status === "playing" && (prevStatus === "stopped" || prevStatus === "paused")) {
        // Fade in from an empty stage only: over a still frame it would blink
        if (prevStatus === "stopped" && renderer.noteCount === 0) renderer.fadeIn();
        renderer.rearmImpacts(seconds);
      }
      prevStatus = status;
    };
    const onSeek = ({ seconds }: { seconds: number }) => {
      if (running(useAppStore.getState().status)) renderer.reset();
      else showStill(seconds);
    };

    // Start each countdown on an empty highway, then let the notes fall from the top
    const onCountdown = () => {
      if (syncEngine.leadInSeconds === null) {
        stopLeadFrame();
        if (leadFrom !== null && syncEngine.countdown?.phase === "go") {
          container.dataset.leadIn = "playing";
        }
        return;
      }
      if (leadId !== syncEngine.leadInId) {
        leadId = syncEngine.leadInId;
        leadFrom = syncEngine.leadInStart;
        const notes = useAppStore.getState().document?.notes ?? [];
        const i = notes.findIndex((n) => n.startSeconds >= syncEngine.leadInStart);
        leadIndex = i < 0 ? notes.length : i;
        renderer.reset();
        stopLeadFrame();
        drawLead();
        leadFrame = requestAnimationFrame(animateLead);
      }
    };
    const offCountdown = syncEngine.subscribeCountdown(onCountdown);
    onCountdown();

    bus.on("note:upcoming", onUpcoming as never);
    bus.on("transport:tick", onTick as never);
    bus.on("transport:stateChange", onStateChange as never);
    const onSeekOrCountdown = (e: { seconds: number }) => {
      if (syncEngine.countingDown) {
        // The restarted lead-in resets the renderer itself.
        renderer.reset();
      } else {
        leadFrom = null;
        stopLeadFrame();
        delete container.dataset.leadIn;
        onSeek(e);
      }
    };
    bus.on("transport:seek", onSeekOrCountdown as never);

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0 && rendererRef.current) {
        rendererRef.current.resize(w, h);
        if (!running(useAppStore.getState().status)) showStill(lastSecondsRef.current);
      }
    });
    ro.observe(container);

    return () => {
      alive = false;
      stopLeadFrame();
      syncEngine.setFallWindow(null);
      offCountdown();
      showStillRef.current = null;
      bus.off("note:upcoming", onUpcoming as never);
      bus.off("transport:tick", onTick as never);
      bus.off("transport:stateChange", onStateChange as never);
      bus.off("transport:seek", onSeekOrCountdown as never);
      ro.disconnect();
      renderer.destroy();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pitchPalette = pitchPaletteFor(settings);
  // Push setting changes into the renderer without remounting
  useEffect(() => {
    rendererRef.current?.setOptions({
      viewportSeconds: settings.viewportSeconds,
      fallingNotesLabelMode: settings.fallingNotesLabelMode,
      showFingering: settings.showFingering && settings.showFingeringOnNotes,
      showHandColors: settings.showHandColors,
      useFlats: settings.useFlats,
      noteFilter: settings.noteFilter,
      colorTheme: settings.colorTheme,
      customColors: settings.customColors,
      pitchPalette,
      showGrid: settings.showGrid,
      showMeasureNums: settings.showMeasureNums,
      measureStarts,
      impactStyle: settings.impactStyle,
      minNoteHeight: settings.minNoteHeight,
      noteCornerRadius: settings.noteCornerRadius,
      showBeatLines: settings.showBeatLines,
      beatStarts,
      showSustainPedal: settings.showSustainPedal,
      sustainRanges: doc?.sustainRanges,
      showNoteOutline: settings.showNoteOutline,
      showSustainedNotes: settings.showSustainedNotes,
      darkMode: settings.theme === "dark",
    });
  }, [
    settings.viewportSeconds,
    settings.fallingNotesLabelMode,
    settings.showFingering,
    settings.showFingeringOnNotes,
    settings.showHandColors,
    settings.useFlats,
    settings.noteFilter,
    settings.colorTheme,
    settings.customColors,
    pitchPalette,
    settings.showGrid,
    settings.showMeasureNums,
    settings.impactStyle,
    measureStarts,
    settings.minNoteHeight,
    settings.noteCornerRadius,
    settings.showBeatLines,
    beatStarts,
    settings.showSustainPedal,
    doc?.sustainRanges,
    settings.showNoteOutline,
    settings.showSustainedNotes,
    settings.theme,
  ]);

  // A new song, or a change to which notes show and where, while not playing:
  // draw the still frame again
  useEffect(() => {
    showStillRef.current?.();
  }, [
    doc,
    settings.transposeSemitones,
    settings.viewportSeconds,
    settings.noteFilter,
    settings.activeHands,
  ]);

  const handleWheel = (e: React.WheelEvent) => {
    if (!doc || !settings.scrollToSeek) return;
    // Seek forward/backward by 30% of the viewport window per scroll tick
    const delta = (e.deltaY > 0 ? 1 : -1) * settings.viewportSeconds * 0.3;
    const next = Math.max(
      0,
      Math.min(doc.totalDuration, useAppStore.getState().currentSeconds + delta)
    );
    seek(next);
  };

  return (
    <div
      ref={containerRef}
      className="w-full flex-1 relative"
      onWheel={handleWheel}
      style={{
        // No minimum: on a short landscape phone (browser bars make the S20 FE
        // shorter than 412 px) a 200 px minimum pushed the keyboard down under
        // the playback bar. The pane still takes all the space left above the keys.
        minHeight: 0,
        // In "all" the parent column carries one continuous glow (so sheet +
        // falling read as one surface, no seam). Other modes paint their own.
        background:
          settings.liveSky !== false
            ? "transparent"
            : settings.layoutMode === "all"
              ? "transparent"
              : "radial-gradient(ellipse at 50% 100%, var(--color-accent-wash) 0%, transparent 65%), var(--color-notes-bg)",
        borderTop: settings.layoutMode === "all" ? "none" : "1px solid var(--color-notes-border)",
      }}
    >
      <SkyBackdrop />
      <StageBackdrop />
      <canvas
        ref={canvasRef}
        style={{ display: "block", width: "100%", height: "100%", position: "relative", zIndex: 1 }}
      />
    </div>
  );
}
