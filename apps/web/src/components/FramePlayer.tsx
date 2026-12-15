"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Pause,
  Play,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { resolveFrameUrl } from "@/lib/api";
import type { NarrativeStep, TimelineInfo } from "@/lib/types";

interface FramePlayerProps {
  timeline: TimelineInfo;
  narrativeSteps: NarrativeStep[];
  currentFrame: number;
  onFrameChange: (index: number) => void;
}

const SPEEDS = [0.1, 0.25, 0.5, 1];

export function FramePlayer({
  timeline,
  narrativeSteps,
  currentFrame,
  onFrameChange,
}: FramePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [autoPauseEnabled, setAutoPauseEnabled] = useState(true);
  const [pausedNotice, setPausedNotice] = useState(false);

  const totalFrames = timeline.total_frames;
  const isSingleFrame = totalFrames <= 1;
  const isAtPassFrame = currentFrame === timeline.pass_frame_index;

  // Playback loop with auto-pause at kick-point
  useEffect(() => {
    if (!isPlaying || isSingleFrame) return;

    const intervalMs = Math.max(40, Math.round(1000 / (timeline.fps * speed)));
    const timer = window.setInterval(() => {
      onFrameChange(
        currentFrame + 1 >= totalFrames ? 0 : currentFrame + 1
      );
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, isSingleFrame, timeline.fps, speed, currentFrame, totalFrames, onFrameChange]);

  // Trigger auto-pause when landing on pass_frame_index
  useEffect(() => {
    if (isPlaying && autoPauseEnabled && currentFrame === timeline.pass_frame_index) {
      setIsPlaying(false);
      setPausedNotice(true);
    }
  }, [isPlaying, autoPauseEnabled, currentFrame, timeline.pass_frame_index]);

  // Keyboard shortcuts: Space, ArrowLeft, ArrowRight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === "Space" && !isSingleFrame) {
        e.preventDefault();
        setPausedNotice(false);
        setIsPlaying((p) => !p);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setIsPlaying(false);
        setPausedNotice(false);
        onFrameChange(Math.max(0, currentFrame - 1));
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setIsPlaying(false);
        setPausedNotice(false);
        onFrameChange(Math.min(totalFrames - 1, currentFrame + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentFrame, totalFrames, isSingleFrame, onFrameChange]);

  const currentFilename = timeline.frame_filenames[currentFrame] || timeline.frame_filenames[0];
  const frameUrl = resolveFrameUrl(timeline.frames_base_url, currentFilename);
  const currentTimeSec = (currentFrame / Math.max(1, timeline.fps)).toFixed(2);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101b] shadow-2xl">
      {/* Broadcast Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/80 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          <span className="font-mono text-xs font-bold tracking-widest text-slate-200 uppercase">
            VAR MONITOR · VISTA TV
          </span>
          {isAtPassFrame && (
            <span className="rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 border border-amber-500/40">
              KICK-POINT (PASE)
            </span>
          )}
          {pausedNotice && (
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              AUTO-PAUSE ACTIVADO
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs text-slate-400 tabular-nums">
          <span>
            FRAME <strong className="text-white">{currentFrame + 1}</strong> / {totalFrames}
          </span>
          <span>·</span>
          <span>{currentTimeSec}s</span>
        </div>
      </div>

      {/* Frame Canvas / Viewport */}
      <div className="relative flex aspect-video items-center justify-center overflow-hidden bg-black">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={frameUrl}
          alt={`Frame ${currentFrame + 1}`}
          style={{ transform: `scale(${zoom})` }}
          className="h-full w-full object-contain transition-transform duration-200 select-none"
        />

        {/* Phase 2 placeholder badge */}
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-slate-700/80 bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur-sm">
          Fase 1: Revisión visual · Las líneas de perspectiva CV y vista 3D se activarán en Fases 2 y 3
        </div>
      </div>

      {/* Controls Bar */}
      <div className="border-t border-slate-800/90 bg-[#0d1422] p-4">
        {/* Scrubber */}
        {!isSingleFrame && (
          <div className="relative mb-4">
            <input
              type="range"
              min={0}
              max={totalFrames - 1}
              value={currentFrame}
              onChange={(e) => {
                setIsPlaying(false);
                setPausedNotice(false);
                onFrameChange(Number(e.target.value));
              }}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-400"
            />
            {/* Kick-point marker */}
            <div
              title={`Instante del pase: Frame ${timeline.pass_frame_index + 1}`}
              style={{
                left: `${(timeline.pass_frame_index / Math.max(1, totalFrames - 1)) * 100}%`,
              }}
              className="pointer-events-none absolute top-0 h-3 w-1 -translate-x-1/2 -translate-y-0.5 rounded-full bg-amber-400 shadow shadow-amber-400/60"
            />
            {/* Narrative markers */}
            {narrativeSteps.map((s) => (
              <div
                key={s.step}
                style={{
                  left: `${(s.frame_index / Math.max(1, totalFrames - 1)) * 100}%`,
                }}
                className="pointer-events-none absolute top-3.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-sky-400/70"
              />
            ))}
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {!isSingleFrame && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPausedNotice(false);
                    setIsPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? "Pausar" : "Reproducir"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPausedNotice(false);
                    onFrameChange(Math.max(0, currentFrame - 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
                  title="Retroceder 1 frame (Flecha izquierda)"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  -1f
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPausedNotice(false);
                    onFrameChange(Math.min(totalFrames - 1, currentFrame + 1));
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
                  title="Avanzar 1 frame (Flecha derecha)"
                >
                  +1f
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPausedNotice(false);
                    onFrameChange(timeline.pass_frame_index);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Ir al pase
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isSingleFrame && (
              <>
                <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition ${
                        speed === sp
                          ? "bg-slate-800 text-emerald-300"
                          : "text-slate-500 hover:text-slate-300"
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={autoPauseEnabled}
                    onChange={(e) => setAutoPauseEnabled(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Auto-pause
                </label>
              </>
            )}

            <button
              type="button"
              onClick={() => setZoom((z) => (z === 1 ? 1.75 : z === 1.75 ? 2.5 : 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 hover:border-slate-500"
            >
              {zoom > 1 ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
              {zoom}x
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
