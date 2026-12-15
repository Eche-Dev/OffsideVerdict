"use client";

import { useRef, useState } from "react";
import { Film, Image as ImageIcon, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import type { AIProvider, LeagueProfile, LeagueProfileId } from "@/lib/types";

interface UploadZoneProps {
  leagueProfiles: LeagueProfile[];
  isLoading: boolean;
  geminiConfigured: boolean;
  openrouterConfigured: boolean;
  onAnalyze: (params: {
    file: File;
    leagueProfile: LeagueProfileId;
    provider: AIProvider;
    userNotes: string;
  }) => void;
}

export function UploadZone({
  leagueProfiles,
  isLoading,
  geminiConfigured,
  openrouterConfigured,
  onAnalyze,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [leagueProfile, setLeagueProfile] = useState<LeagueProfileId>("UEFA_FIFA_SAOT");
  const [provider, setProvider] = useState<AIProvider>(
    geminiConfigured ? "gemini" : openrouterConfigured ? "openrouter" : "gemini"
  );
  const [userNotes, setUserNotes] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const handleFilePick = (file: File | undefined) => {
    if (!file) return;
    setSelectedFile(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || isLoading) return;
    onAnalyze({
      file: selectedFile,
      leagueProfile,
      provider,
      userNotes,
    });
  };

  const isVideo = selectedFile?.type.startsWith("video/");

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800/90 bg-[#0c121e]/95 p-6 shadow-2xl shadow-black/40"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Sala VOR — Fase 1 MVP
          </span>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-white">
            Sube una jugada para revisión arbitral
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Acepta clips cortos de video (MP4, MOV, WebM) o capturas (JPG, PNG, WebP). Extracción automática frame a frame y dictamen con Regla 11 IFAB vigente.
          </p>
        </div>
      </div>

      {/* Dropzone */}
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
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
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
              Arrastra tu video o imagen aquí, o <span className="text-emerald-400">explora tus archivos</span>
            </p>
            <p className="text-xs text-slate-500">
              Recomendado: clips de 3 a 8 segundos alrededor del pase (máx. 60 MB)
            </p>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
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
          <p className="mt-1.5 text-xs text-slate-500">
            {leagueProfiles.find((p) => p.id === leagueProfile)?.description}
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            Motor de IA Arbitral
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProvider("gemini")}
              className={`rounded-lg border px-3 py-2.5 text-left text-sm transition ${
                provider === "gemini"
                  ? "border-emerald-500 bg-emerald-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="font-semibold">Gemini API</div>
              <div className="text-[11px] text-slate-400">
                {geminiConfigured ? "Clave lista" : "Sin clave en .env"}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setProvider("openrouter")}
              className={`rounded-lg border px-3 py-2.5 text-left text-sm transition ${
                provider === "openrouter"
                  ? "border-emerald-500 bg-emerald-500/15 text-white"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:border-slate-600"
              }`}
            >
              <div className="font-semibold">OpenRouter</div>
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
          placeholder="Ej: Revisar si el dorsal 9 interfiere en la visión del portero o si el defensa juega deliberadamente..."
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Submit */}
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="submit"
          disabled={!selectedFile || isLoading}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {isLoading ? "Analizando jugada frame a frame..." : "Iniciar Revisión VAR"}
        </button>
      </div>
    </form>
  );
}
