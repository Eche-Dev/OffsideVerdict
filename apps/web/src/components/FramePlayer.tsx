"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Crosshair,
  Eye,
  EyeOff,
  Pause,
  Play,
  RefreshCw,
  Sliders,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { resolveFrameUrl } from "@/lib/api";
import type {
  AttackDirection,
  CalibrationQuad,
  CVGeometryResult,
  LeagueProfileId,
  NarrativeStep,
  RecalibrateRequest,
  TimelineInfo,
} from "@/lib/types";

interface FramePlayerProps {
  analysisId: string;
  leagueProfile: LeagueProfileId;
  timeline: TimelineInfo;
  narrativeSteps: NarrativeStep[];
  currentFrame: number;
  cvGeometry: CVGeometryResult | null;
  isRecalibrating: boolean;
  onFrameChange: (index: number) => void;
  onRecalibrate: (payload: RecalibrateRequest) => Promise<void>;
}

const SPEEDS = [0.1, 0.25, 0.5, 1];
type CornerKey = "top_left" | "top_right" | "bottom_right" | "bottom_left";

const DEFAULT_QUAD: CalibrationQuad = {
  top_left: { x: 0.22, y: 0.26 },
  top_right: { x: 0.78, y: 0.26 },
  bottom_right: { x: 0.92, y: 0.86 },
  bottom_left: { x: 0.08, y: 0.86 },
  ref_width_m: 16.5,
  ref_height_m: 40.32,
};

export function FramePlayer({
  analysisId,
  leagueProfile,
  timeline,
  narrativeSteps,
  currentFrame,
  cvGeometry,
  isRecalibrating,
  onFrameChange,
  onRecalibrate,
}: FramePlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(0.5);
  const [zoom, setZoom] = useState(1);
  const [autoPauseEnabled, setAutoPauseEnabled] = useState(true);
  const [pausedNotice, setPausedNotice] = useState(false);

  // Phase 2: VAR Overlay + Operator Mode state
  const [showOverlay, setShowOverlay] = useState(true);
  const [showKeypoints, setShowKeypoints] = useState(true);
  const [operatorMode, setOperatorMode] = useState(false);
  const [quad, setQuad] = useState<CalibrationQuad>(
    cvGeometry?.calibration_quad ?? DEFAULT_QUAD
  );
  const [attackDirection, setAttackDirection] = useState<AttackDirection>(
    cvGeometry?.attack_direction ?? "right"
  );
  const [defenderCluster, setDefenderCluster] = useState<"team_a" | "team_b">(
    cvGeometry?.defender_team_cluster ?? "team_b"
  );
  const [selectedDefId, setSelectedDefId] = useState<number | null>(
    cvGeometry?.offside_lines.defender_player_id ?? null
  );
  const [selectedAttId, setSelectedAttId] = useState<number | null>(
    cvGeometry?.offside_lines.attacker_player_id ?? null
  );
  const [draggingCorner, setDraggingCorner] = useState<CornerKey | null>(null);
  const mediaBoxRef = useRef<HTMLDivElement | null>(null);

  // Sync local operator controls when new cvGeometry arrives
  useEffect(() => {
    if (!cvGeometry) return;
    setQuad(cvGeometry.calibration_quad);
    setAttackDirection(cvGeometry.attack_direction);
    setDefenderCluster(cvGeometry.defender_team_cluster);
    setSelectedDefId(cvGeometry.offside_lines.defender_player_id);
    setSelectedAttId(cvGeometry.offside_lines.attacker_player_id);
  }, [cvGeometry]);

  const totalFrames = timeline.total_frames;
  const isSingleFrame = totalFrames <= 1;
  const isAtPassFrame = currentFrame === timeline.pass_frame_index;
  const hasOverlayForCurrentFrame =
    Boolean(cvGeometry) && cvGeometry?.frame_index === currentFrame;

  // Playback loop with auto-pause at kick-point
  useEffect(() => {
    if (!isPlaying || isSingleFrame) return;
    const intervalMs = Math.max(40, Math.round(1000 / (timeline.fps * speed)));
    const timer = window.setInterval(() => {
      onFrameChange(currentFrame + 1 >= totalFrames ? 0 : currentFrame + 1);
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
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

  // Handle dragging calibration quad corners
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingCorner || !mediaBoxRef.current) return;
    const rect = mediaBoxRef.current.getBoundingClientRect();
    const nx = Math.max(0.01, Math.min(0.99, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.01, Math.min(0.99, (e.clientY - rect.top) / rect.height));
    setQuad((prev) => ({
      ...prev,
      [draggingCorner]: { x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) },
    }));
  };

  const triggerRecalibrate = async (overrides?: Partial<RecalibrateRequest>) => {
    await onRecalibrate({
      analysis_id: analysisId,
      frame_index: overrides?.frame_index ?? currentFrame,
      attack_direction: overrides?.attack_direction ?? attackDirection,
      defender_team_cluster: overrides?.defender_team_cluster ?? defenderCluster,
      league_profile: leagueProfile,
      calibration_quad: overrides?.calibration_quad ?? quad,
      selected_defender_id:
        overrides?.selected_defender_id !== undefined
          ? overrides.selected_defender_id
          : selectedDefId,
      selected_attacker_id:
        overrides?.selected_attacker_id !== undefined
          ? overrides.selected_attacker_id
          : selectedAttId,
    });
  };

  const currentFilename =
    timeline.frame_filenames[currentFrame] || timeline.frame_filenames[0];
  const frameUrl = resolveFrameUrl(timeline.frames_base_url, currentFilename);
  const currentTimeSec = (currentFrame / Math.max(1, timeline.fps)).toFixed(2);
  const lines = cvGeometry?.offside_lines;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101b] shadow-2xl">
      {/* Broadcast Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/80 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
          <span className="font-mono text-xs font-bold tracking-widest text-slate-200 uppercase">
            VAR MONITOR · VISTA TV
          </span>
          {isAtPassFrame && (
            <span className="rounded border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
              KICK-POINT (PASE)
            </span>
          )}
          {pausedNotice && (
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
              AUTO-PAUSE
            </span>
          )}
          {cvGeometry && (
            <span className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">
              <Cpu className="h-3 w-3" />
              {cvGeometry.device_used}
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

      {/* Viewport with aligned SVG Broadcast Overlay */}
      <div
        className="relative flex items-center justify-center overflow-hidden bg-black"
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDraggingCorner(null)}
        onPointerLeave={() => setDraggingCorner(null)}
      >
        <div
          ref={mediaBoxRef}
          style={{ transform: `scale(${zoom})` }}
          className="relative inline-block w-full transition-transform duration-200 select-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={frameUrl}
            alt={`Frame ${currentFrame + 1}`}
            className="block h-auto max-h-[560px] w-full object-contain"
            draggable={false}
          />

          {/* SVG Layer aligned 1:1 to image dimensions */}
          {(showOverlay && hasOverlayForCurrentFrame && cvGeometry) || operatorMode ? (
            <svg
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {/* Operator Mode Perspective Calibration Quad */}
              {operatorMode && (
                <g>
                  <polygon
                    points={`${quad.top_left.x * 1000},${quad.top_left.y * 1000} ${
                      quad.top_right.x * 1000
                    },${quad.top_right.y * 1000} ${quad.bottom_right.x * 1000},${
                      quad.bottom_right.y * 1000
                    } ${quad.bottom_left.x * 1000},${quad.bottom_left.y * 1000}`}
                    fill="rgba(16, 185, 129, 0.12)"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeDasharray="10 6"
                  />
                </g>
              )}

              {/* Perspective Offside Lines */}
              {showOverlay && hasOverlayForCurrentFrame && lines && (
                <g>
                  {lines.defender_line && (
                    <>
                      <line
                        x1={lines.defender_line.start.x * 1000}
                        y1={lines.defender_line.start.y * 1000}
                        x2={lines.defender_line.end.x * 1000}
                        y2={lines.defender_line.end.y * 1000}
                        stroke="rgba(56, 189, 248, 0.35)"
                        strokeWidth="9"
                      />
                      <line
                        x1={lines.defender_line.start.x * 1000}
                        y1={lines.defender_line.start.y * 1000}
                        x2={lines.defender_line.end.x * 1000}
                        y2={lines.defender_line.end.y * 1000}
                        stroke="#38bdf8"
                        strokeWidth="3.2"
                      />
                    </>
                  )}

                  {lines.attacker_line && (
                    <>
                      <line
                        x1={lines.attacker_line.start.x * 1000}
                        y1={lines.attacker_line.start.y * 1000}
                        x2={lines.attacker_line.end.x * 1000}
                        y2={lines.attacker_line.end.y * 1000}
                        stroke="rgba(239, 68, 68, 0.35)"
                        strokeWidth="9"
                      />
                      <line
                        x1={lines.attacker_line.start.x * 1000}
                        y1={lines.attacker_line.start.y * 1000}
                        x2={lines.attacker_line.end.x * 1000}
                        y2={lines.attacker_line.end.y * 1000}
                        stroke="#ef4444"
                        strokeWidth="3.2"
                      />
                    </>
                  )}

                  {/* Vertical Drop-lines from leading valid body part to turf */}
                  {lines.drop_lines.map((dl, i) => {
                    const color = dl.role === "defender" ? "#38bdf8" : "#ef4444";
                    return (
                      <g key={`${dl.role}-${i}`}>
                        <line
                          x1={dl.body_point.x * 1000}
                          y1={dl.body_point.y * 1000}
                          x2={dl.ground_point.x * 1000}
                          y2={dl.ground_point.y * 1000}
                          stroke={color}
                          strokeWidth="2.5"
                          strokeDasharray="6 4"
                        />
                        <circle
                          cx={dl.body_point.x * 1000}
                          cy={dl.body_point.y * 1000}
                          r="6"
                          fill={color}
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <circle
                          cx={dl.ground_point.x * 1000}
                          cy={dl.ground_point.y * 1000}
                          r="4.5"
                          fill="#ffffff"
                          stroke={color}
                          strokeWidth="2"
                        />
                      </g>
                    );
                  })}

                  {/* Detected players & valid IFAB keypoints */}
                  {cvGeometry?.players.map((p) => {
                    const isDefRef = p.player_id === lines.defender_player_id;
                    const isAttRef = p.player_id === lines.attacker_player_id;
                    const strokeColor =
                      p.role === "defender" ? "#38bdf8" : "#ef4444";
                    const [x1, y1, x2, y2] = p.bbox;
                    return (
                      <g key={p.player_id}>
                        <rect
                          x={x1 * 1000}
                          y={y1 * 1000}
                          width={(x2 - x1) * 1000}
                          height={(y2 - y1) * 1000}
                          fill="none"
                          stroke={strokeColor}
                          strokeOpacity={isDefRef || isAttRef ? 0.9 : 0.35}
                          strokeWidth={isDefRef || isAttRef ? 2.5 : 1.2}
                          strokeDasharray={isDefRef || isAttRef ? undefined : "4 4"}
                        />
                        {showKeypoints &&
                          p.valid_keypoints.map((k, kIdx) => (
                            <circle
                              key={`${p.player_id}-${k.name}-${kIdx}`}
                              cx={k.x * 1000}
                              cy={k.y * 1000}
                              r="2.6"
                              fill={strokeColor}
                              fillOpacity="0.85"
                            />
                          ))}
                      </g>
                    );
                  })}
                </g>
              )}
            </svg>
          ) : null}

          {/* Draggable HTML handles for Operator Mode calibration quad */}
          {operatorMode &&
            (
              [
                ["top_left", "TL"],
                ["top_right", "TR"],
                ["bottom_right", "BR"],
                ["bottom_left", "BL"],
              ] as [CornerKey, string][]
            ).map(([corner, label]) => (
              <button
                key={corner}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setDraggingCorner(corner);
                }}
                style={{
                  left: `${quad[corner].x * 100}%`,
                  top: `${quad[corner].y * 100}%`,
                }}
                className="absolute z-20 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-2 border-white bg-emerald-500 font-mono text-[9px] font-black text-slate-950 shadow-lg active:cursor-grabbing"
                title={`Arrastra para alinear esquina ${label} del área o líneas del césped`}
              >
                {label}
              </button>
            ))}

          {/* Player ID pills in overlay */}
          {showOverlay &&
            hasOverlayForCurrentFrame &&
            cvGeometry?.players.map((p) => {
              const isDefRef = p.player_id === lines?.defender_player_id;
              const isAttRef = p.player_id === lines?.attacker_player_id;
              if (!isDefRef && !isAttRef && !operatorMode) return null;
              return (
                <div
                  key={`tag-${p.player_id}`}
                  style={{
                    left: `${p.bbox[0] * 100}%`,
                    top: `${Math.max(2, p.bbox[1] * 100 - 4)}%`,
                  }}
                  className={`pointer-events-none absolute z-10 flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold shadow ${
                    p.role === "defender"
                      ? "bg-sky-500/90 text-slate-950"
                      : "bg-red-500/90 text-white"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full border border-black/40"
                    style={{ backgroundColor: p.jersey_color }}
                  />
                  #{p.player_id} {isDefRef ? "DEF" : isAttRef ? "ATK" : ""}
                </div>
              );
            })}
        </div>

        {/* Floating Broadcast Geometry Banner */}
        {hasOverlayForCurrentFrame && lines && (
          <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-950/85 px-3 py-2 text-xs backdrop-blur-md">
            <div className="flex items-center gap-2">
              <span
                className={`rounded px-2 py-0.5 font-mono text-[11px] font-black ${
                  lines.geometric_decision === "OFFSIDE"
                    ? "bg-red-500/20 text-red-300 border border-red-500/40"
                    : lines.geometric_decision === "ONSIDE"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                }`}
              >
                CV: {lines.geometric_decision}
                {lines.margin_cm !== null
                  ? ` (${lines.margin_cm > 0 ? "+" : ""}${lines.margin_cm} cm)`
                  : ""}
              </span>
              <span className="hidden text-slate-300 sm:inline">
                {lines.geometric_note}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Defensor
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-red-500" /> Atacante
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Playback & Overlay Controls Bar */}
      <div className="border-t border-slate-800/90 bg-[#0d1422] p-4">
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
            <div
              title={`Instante del pase: Frame ${timeline.pass_frame_index + 1}`}
              style={{
                left: `${(timeline.pass_frame_index / Math.max(1, totalFrames - 1)) * 100}%`,
              }}
              className="pointer-events-none absolute top-0 h-3 w-1 -translate-x-1/2 -translate-y-0.5 rounded-full bg-amber-400 shadow shadow-amber-400/60"
            />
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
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

            <button
              type="button"
              onClick={() => setOperatorMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                operatorMode
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                  : "border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500/50"
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Modo Operador VAR
            </button>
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
              onClick={() => setShowOverlay((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500"
              title="Mostrar u ocultar líneas VAR"
            >
              {showOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              Líneas
            </button>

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

        {/* Operator VAR Calibration Panel */}
        {operatorMode && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-slate-950/90 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Calibración Asistida — Modo Operador VAR
                </h4>
                <p className="text-[11px] text-slate-400">
                  Arrastra los 4 nodos verdes (TL, TR, BR, BL) sobre el césped para alinear la perspectiva del área o franjas, y recalcula en tu GPU al instante.
                </p>
              </div>
              <button
                type="button"
                disabled={isRecalibrating}
                onClick={() => triggerRecalibrate()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRecalibrating ? "animate-spin" : ""}`}
                />
                {isRecalibrating
                  ? "Recalculando CV..."
                  : `Recalcular en Frame #${currentFrame + 1}`}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Dirección de ataque
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAttackDirection("left");
                      triggerRecalibrate({ attack_direction: "left" });
                    }}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold ${
                      attackDirection === "left"
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-700 bg-slate-900 text-slate-400"
                    }`}
                  >
                    ← Izquierda
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAttackDirection("right");
                      triggerRecalibrate({ attack_direction: "right" });
                    }}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold ${
                      attackDirection === "right"
                        ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                        : "border-slate-700 bg-slate-900 text-slate-400"
                    }`}
                  >
                    Derecha →
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                  Equipos detectados
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextCluster = defenderCluster === "team_a" ? "team_b" : "team_a";
                    setDefenderCluster(nextCluster);
                    setSelectedDefId(null);
                    setSelectedAttId(null);
                    triggerRecalibrate({
                      defender_team_cluster: nextCluster,
                      selected_defender_id: null,
                      selected_attacker_id: null,
                    });
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                  Intercambiar ATK / DEF
                </button>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-sky-300">
                  Defensor de referencia
                </label>
                <select
                  value={selectedDefId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setSelectedDefId(val);
                    triggerRecalibrate({ selected_defender_id: val });
                  }}
                  className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="">Automático (más atrasado)</option>
                  {(cvGeometry?.players ?? []).map((p) => (
                    <option key={`def-${p.player_id}`} value={p.player_id}>
                      Jugador #{p.player_id} ({p.leading_part_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-red-300">
                  Atacante de referencia
                </label>
                <select
                  value={selectedAttId ?? ""}
                  onChange={(e) => {
                    const val = e.target.value ? Number(e.target.value) : null;
                    setSelectedAttId(val);
                    triggerRecalibrate({ selected_attacker_id: val });
                  }}
                  className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="">Automático (más adelantado)</option>
                  {(cvGeometry?.players ?? []).map((p) => (
                    <option key={`att-${p.player_id}`} value={p.player_id}>
                      Jugador #{p.player_id} ({p.leading_part_name})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showKeypoints}
                  onChange={(e) => setShowKeypoints(e.target.checked)}
                  className="accent-emerald-500"
                />
                Mostrar puntos anatómicos válidos (Regla 11.1 — sin brazos/manos)
              </label>

              <button
                type="button"
                onClick={() => {
                  setQuad(DEFAULT_QUAD);
                  triggerRecalibrate({ calibration_quad: DEFAULT_QUAD });
                }}
                className="text-slate-400 underline underline-offset-4 hover:text-white"
              >
                Restablecer plano por defecto
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
