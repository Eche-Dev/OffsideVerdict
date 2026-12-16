"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Box,
  Columns2,
  Cpu,
  MonitorPlay,
  RotateCcw,
  Shield,
} from "lucide-react";
import { FramePlayer } from "@/components/FramePlayer";
import { NarrativeTimeline } from "@/components/NarrativeTimeline";
import { UploadZone } from "@/components/UploadZone";
import { VerdictPanel } from "@/components/VerdictPanel";
import {
  analyzeMedia,
  analyzeUrl,
  fetchHealth,
  fetchRules,
  recalibrateGeometry,
} from "@/lib/api";
import type {
  AIProvider,
  AnalysisFocus,
  AnalysisResponse,
  AnalyzeUrlRequest,
  CVGeometryResult,
  HealthResponse,
  LeagueProfileId,
  RecalibrateRequest,
  RulesPayload,
  VorMode,
} from "@/lib/types";

const Var3DViewer = dynamic(
  () => import("@/components/Var3DViewer").then((mod) => mod.Var3DViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[460px] items-center justify-center rounded-2xl border border-slate-800 bg-[#0b101b] font-mono text-xs text-slate-400">
        Cargando escena VAR 3D (SAOT WebGL)...
      </div>
    ),
  }
);

type ViewMode = "tv" | "3d" | "split";

const FALLBACK_PROFILES = [
  {
    id: "UEFA_FIFA_SAOT" as LeagueProfileId,
    name: "UEFA / FIFA (SAOT Estándar)",
    technology: "SAOT",
    tolerance_cm: 0,
    description: "Medición al milímetro sin banda de tolerancia adicional.",
  },
  {
    id: "PREMIER_LEAGUE_SAOT" as LeagueProfileId,
    name: "Premier League (SAOT + Tolerancia ~5 cm)",
    technology: "SAOT + Thicker Lines",
    tolerance_cm: 5,
    description: "Protocolo vigente con banda de tolerancia ~5 cm a favor del atacante.",
  },
  {
    id: "LALIGA_SAOT" as LeagueProfileId,
    name: "LaLiga (SAOT Estándar)",
    technology: "SAOT",
    tolerance_cm: 0,
    description: "Aplicación estricta de la Regla 11 IFAB mediante SAOT.",
  },
  {
    id: "IFAB_STANDARD" as LeagueProfileId,
    name: "IFAB Estándar (VAR Tradicional)",
    technology: "VAR 2D",
    tolerance_cm: 0,
    description: "Aplicación directa de la Regla 11 IFAB sin calibración SAOT.",
  },
];

export default function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [rules, setRules] = useState<RulesPayload | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [cvGeometry, setCvGeometry] = useState<CVGeometryResult | null>(null);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("tv");
  const [isLoading, setIsLoading] = useState(false);
  const [isRecalibrating, setIsRecalibrating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => setHealth(null));
    fetchRules().then(setRules).catch(() => setRules(null));
  }, []);

  const handleAnalyzeFile = async (params: {
    file: File;
    leagueProfile: LeagueProfileId;
    provider: AIProvider;
    analysisFocus: AnalysisFocus;
    vorMode: VorMode;
    userNotes: string;
  }) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await analyzeMedia(params);
      setAnalysis(result);
      setCvGeometry(result.cv_geometry ?? null);
      setCurrentFrame(result.timeline.pass_frame_index);
      setViewMode("tv");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado al analizar la jugada."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyzeUrl = async (payload: AnalyzeUrlRequest) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await analyzeUrl(payload);
      setAnalysis(result);
      setCvGeometry(result.cv_geometry ?? null);
      setCurrentFrame(result.timeline.pass_frame_index);
      setViewMode("tv");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error inesperado al analizar el enlace."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleRecalibrate = async (payload: RecalibrateRequest) => {
    setIsRecalibrating(true);
    setError(null);
    try {
      const updated = await recalibrateGeometry(payload);
      setCvGeometry(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al recalibrar la geometría CV."
      );
    } finally {
      setIsRecalibrating(false);
    }
  };

  const leagueProfiles = rules?.league_profiles ?? FALLBACK_PROFILES;

  return (
    <div className="min-h-screen bg-[#070b12]">
      {/* Top Broadcast Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight text-white">
                OFFSIDE<span className="text-emerald-400">VERDICT</span>
              </h1>
              <p className="font-mono text-[11px] text-slate-400">
                VAR 3D SAOT + ÁRBITRO IA · REGLA 11 IFAB VIGENTE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {health?.cv?.cv_available && (
              <div className="hidden items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 font-mono text-[11px] text-sky-300 md:flex">
                <Cpu className="h-3.5 w-3.5" />
                <span>
                  {health.cv.cuda_available
                    ? health.cv.gpu_name || "CUDA GPU"
                    : "CV CPU"}
                </span>
              </div>
            )}

            <div className="hidden items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1 font-mono text-[11px] sm:flex">
              <Activity
                className={`h-3.5 w-3.5 ${
                  health ? "text-emerald-400" : "text-red-400"
                }`}
              />
              <span className="text-slate-300">
                {health ? "API VAR Conectada" : "API Desconectada"}
              </span>
            </div>

            {analysis && (
              <button
                type="button"
                onClick={() => {
                  setAnalysis(null);
                  setCvGeometry(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Nueva jugada
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold text-red-100">Aviso del sistema VAR</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
        )}

        {!analysis ? (
          <div className="mx-auto max-w-3xl">
            <UploadZone
              leagueProfiles={leagueProfiles}
              isLoading={isLoading}
              geminiConfigured={Boolean(health?.providers.gemini_configured)}
              openrouterConfigured={Boolean(health?.providers.openrouter_configured)}
              onAnalyzeFile={handleAnalyzeFile}
              onAnalyzeUrl={handleAnalyzeUrl}
            />

            {rules && (
              <div className="mt-6 rounded-xl border border-slate-800/80 bg-[#0b101b] p-4 text-xs text-slate-400">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">
                    {rules.metadata.source} — {rules.metadata.edition}
                  </span>
                  <span className="font-mono text-emerald-400">
                    {rules.articles.length} artículos oficiales cargados
                  </span>
                </div>
                <p className="mt-1 text-slate-500">{rules.metadata.strict_policy}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* View Mode Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0c121e] px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode("tv")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === "tv"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <MonitorPlay className="h-3.5 w-3.5" />
                  Vista TV (Frame + CV)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("3d")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === "3d"
                      ? "bg-sky-400 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Box className="h-3.5 w-3.5" />
                  Reconstrucción 3D (SAOT)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("split")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    viewMode === "split"
                      ? "bg-indigo-400 text-slate-950"
                      : "text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  Vista Dividida (TV + 3D)
                </button>
              </div>

              <span className="font-mono text-[11px] text-slate-400">
                Motor IA: <strong className="text-slate-200">{analysis.provider_used}</strong>
              </span>
            </div>

            {viewMode === "split" ? (
              <div className="space-y-6">
                <div className="grid gap-6 xl:grid-cols-2">
                  <FramePlayer
                    analysisId={analysis.analysis_id}
                    leagueProfile={analysis.league_profile}
                    timeline={analysis.timeline}
                    narrativeSteps={analysis.narrative_steps}
                    currentFrame={currentFrame}
                    cvGeometry={cvGeometry}
                    isRecalibrating={isRecalibrating}
                    onFrameChange={setCurrentFrame}
                    onRecalibrate={handleRecalibrate}
                  />
                  <Var3DViewer
                    cvGeometry={cvGeometry}
                    leagueProfiles={leagueProfiles}
                    initialLeagueProfile={analysis.league_profile}
                  />
                </div>
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-7">
                    <NarrativeTimeline
                      steps={analysis.narrative_steps}
                      currentFrame={currentFrame}
                      onSelectFrame={setCurrentFrame}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <VerdictPanel analysis={analysis} cvGeometry={cvGeometry} />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7 xl:col-span-8">
                  {viewMode === "tv" ? (
                    <FramePlayer
                      analysisId={analysis.analysis_id}
                      leagueProfile={analysis.league_profile}
                      timeline={analysis.timeline}
                      narrativeSteps={analysis.narrative_steps}
                      currentFrame={currentFrame}
                      cvGeometry={cvGeometry}
                      isRecalibrating={isRecalibrating}
                      onFrameChange={setCurrentFrame}
                      onRecalibrate={handleRecalibrate}
                    />
                  ) : (
                    <Var3DViewer
                      cvGeometry={cvGeometry}
                      leagueProfiles={leagueProfiles}
                      initialLeagueProfile={analysis.league_profile}
                    />
                  )}

                  <NarrativeTimeline
                    steps={analysis.narrative_steps}
                    currentFrame={currentFrame}
                    onSelectFrame={setCurrentFrame}
                  />
                </div>

                <div className="lg:col-span-5 xl:col-span-4">
                  <VerdictPanel analysis={analysis} cvGeometry={cvGeometry} />
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
