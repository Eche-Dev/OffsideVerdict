"use client";

import { useRef, useState } from "react";
import {
  Film,
  Image as ImageIcon,
  Link2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from "lucide-react";
import type {
  AIProvider,
  AnalysisFocus,
  AnalyzeUrlRequest,
  LeagueProfile,
  LeagueProfileId,
  VorMode,
} from "@/lib/types";

interface UploadZoneProps {
  leagueProfiles: LeagueProfile[];
  isLoading: boolean;
  geminiConfigured: boolean;
  openrouterConfigured: boolean;
  onAnalyzeFile: (params: {
    file: File;
    leagueProfile: LeagueProfileId;
    provider: AIProvider;
    analysisFocus: AnalysisFocus;
    vorMode: VorMode;
    userNotes: string;
  }) => void;
  onAnalyzeUrl: (payload: AnalyzeUrlRequest) => void;
}

export function UploadZone({
  leagueProfiles,
  isLoading,
  geminiConfigured,
  openrouterConfigured,
  onAnalyzeFile,
  onAnalyzeUrl,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [inputMode, setInputMode] = useState<"file" | "url">("file");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [startSec, setStartSec] = useState(0);
  const [durationSec, setDurationSec] = useState(8);
  const [leagueProfile, setLeagueProfile] =
    useState<LeagueProfileId>("UEFA_FIFA_SAOT");
  const [analysisFocus, setAnalysisFocus] = useState<AnalysisFocus>("offside");
  const [vorMode, setVorMode] = useState<VorMode>("single");
  const [provider, setProvider] = useState<AIProvider>(
    openrouterConfigured ? "openrouter" : geminiConfigured ? "gemini" : "gemini"
  );
  const [userNotes, setUserNotes] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    if (inputMode === "file") {
      if (!selectedFile) return;
      onAnalyzeFile({
        file: selectedFile,
        leagueProfile,
        provider,
        analysisFocus,
        vorMode,
        userNotes,
      });
    } else {
      if (!videoUrl.trim()) return;
      onAnalyzeUrl({
        url: videoUrl.trim(),
        start_sec: startSec,
        duration_sec: durationSec,
        league_profile: leagueProfile,
        provider,
        analysis_focus: analysisFocus,
        vor_mode: vorMode,
        user_notes: userNotes,
      });
    }
  };

  const isVideo = selectedFile?.type.startsWith("video/");
  const canSubmit =
    !isLoading &&
    (inputMode === "file" ? Boolean(selectedFile) : videoUrl.trim().length >= 8);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800/90 bg-[#0c121e]/95 p-6 shadow-2xl shadow-black/40"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Sala VOR — Reglas IFAB 11 & 12 + CV GPU + 3D SAOT
          </span>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-white">
            Analiza cualquier jugada polémica
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Sube un video/imagen o pega un enlace de YouTube, X o TikTok. Extracción frame a frame, líneas en perspectiva en GPU y reconstrucción 3D SAOT.
          </p>
        </div>
      </div>

      {/* Input Mode Tabs */}
      <div className="mb-4 inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
        <button
          type="button"
          onClick={() => setInputMode("file")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
            inputMode === "file"
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5" />
          Subir Archivo
        </button>
        <button
          type="button"
          onClick={() => setInputMode("url")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
            inputMode === "url"
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Pegar Enlace (YouTube / X / TikTok)
        </button>
      </div>

      {/* File Dropzone OR URL Input */}
      {inputMode === "file" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFilePick(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-9 text-center transition ${
            isDragging
              ? "border-emerald-400 bg-emerald-500/10"
              : selectedFile
              ? "border-emerald-500/50 bg-slate-900/70"
              : "border-slate-700 bg-slate-900/40 hover:border-slate-500 hover:bg-slate-900/70"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept="video/*,image/*"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />

          {selectedFile ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                {isVideo ? <Film className="h-6 w-6" /> : <ImageIcon className="h-6 w-6" />}
              </div>
              <p className="text-sm font-semibold text-white">{selectedFile.name}</p>
              <p className="font-mono text-xs text-slate-400">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB ·{" "}
                {isVideo ? "Video (extracción frame a frame)" : "Imagen estática"}
              </p>
              <span className="mt-1 text-xs text-emerald-400 underline underline-offset-4">
                Haz clic para cambiar archivo
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-slate-300 transition group-hover:bg-emerald-500/15 group-hover:text-emerald-400">
                <UploadCloud className="h-6 w-6" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                Arrastra tu video o imagen aquí, o{" "}
                <span className="text-emerald-400">explora tus archivos</span>
              </p>
              <p className="text-xs text-slate-500">
                Recomendado: clips de 3 a 8 segundos alrededor del pase (máx. 60 MB)
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/50 p-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              URL del video de la jugada
            </label>
            <input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... o https://x.com/.../status/..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Segundo inicial del recorte (s)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={startSec}
                onChange={(e) => setStartSec(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Duración a analizar (1–15 s)
              </label>
              <input
                type="number"
                min={1}
                max={15}
                step={1}
                value={durationSec}
                onChange={(e) =>
                  setDurationSec(Math.min(15, Math.max(1, Number(e.target.value))))
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100"
              />
            </div>
          </div>
        </div>
      )}

      {/* Analysis Focus + VOR Mode */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Enfoque Reglamentario (IFAB)
          </label>
          <select
            value={analysisFocus}
            onChange={(e) => setAnalysisFocus(e.target.value as AnalysisFocus)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="offside">Fuera de Juego — Regla 11 IFAB</option>
            <option value="handball_foul">Mano, Faltas y Penales — Regla 12 IFAB</option>
            <option value="full_var">Revisión VAR Integral (Reglas 11 + 12)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Protocolo de Sala VOR
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVorMode("single")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                vorMode === "single"
                  ? "border-emerald-500 bg-emerald-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="font-bold">Estándar (Rápido)</div>
              <div className="text-[11px] text-slate-400">1 Árbitro VAR IA</div>
            </button>
            <button
              type="button"
              onClick={() => setVorMode("multi_agent")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                vorMode === "multi_agent"
                  ? "border-sky-400 bg-sky-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="flex items-center gap-1 font-bold">
                <Users className="h-3.5 w-3.5 text-sky-400" />
                Sala VOR Multi-Agente
              </div>
              <div className="text-[11px] text-slate-400">VAR + AVAR Auditor</div>
            </button>
          </div>
        </div>
      </div>

      {/* League Protocol + Provider */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Protocolo VAR Vigente (Liga)
          </label>
          <select
            value={leagueProfile}
            onChange={(e) => setLeagueProfile(e.target.value as LeagueProfileId)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            {leagueProfiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Motor de IA Principal
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProvider("gemini")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                provider === "gemini"
                  ? "border-emerald-500 bg-emerald-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="font-bold">Gemini API</div>
              <div className="text-[11px] text-slate-400">
                {geminiConfigured ? "Clave lista" : "Sin clave en .env"}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setProvider("openrouter")}
              className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                provider === "openrouter"
                  ? "border-emerald-500 bg-emerald-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="font-bold">OpenRouter</div>
              <div className="text-[11px] text-slate-400">
                {openrouterConfigured ? "Clave lista" : "Sin clave en .env"}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Optional notes */}
      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
          Notas opcionales para la Sala VOR
        </label>
        <input
          type="text"
          value={userNotes}
          onChange={(e) => setUserNotes(e.target.value)}
          placeholder="Ej: Revisar posible mano en el área o interferencia al portero..."
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Submit */}
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading ? "Analizando jugada en Sala VOR..." : "Iniciar Revisión VAR"}
        </button>
      </div>
    </form>
  );
}
