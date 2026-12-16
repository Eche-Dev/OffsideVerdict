"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  Scale,
  Users,
  XCircle,
} from "lucide-react";
import { resolveFrameUrl } from "@/lib/api";
import type { AnalysisResponse, CVGeometryResult } from "@/lib/types";

interface VerdictPanelProps {
  analysis: AnalysisResponse;
  cvGeometry?: CVGeometryResult | null;
}

const DECISION_STYLES = {
  OFFSIDE: {
    label: "FUERA DE JUEGO",
    hex: "#ef4444",
    banner: "border-red-500/40 bg-gradient-to-br from-red-950/60 to-slate-950",
    icon: XCircle,
    iconColor: "text-red-400",
    bar: "bg-red-500",
  },
  ONSIDE: {
    label: "HABILITADO / GOL VÁLIDO",
    hex: "#10b981",
    banner: "border-emerald-500/40 bg-gradient-to-br from-emerald-950/60 to-slate-950",
    icon: CheckCircle2,
    iconColor: "text-emerald-400",
    bar: "bg-emerald-500",
  },
  FOUL_OR_HANDBALL: {
    label: "INFRACCIÓN / MANO PUNIBLE",
    hex: "#ef4444",
    banner: "border-red-500/40 bg-gradient-to-br from-red-950/60 to-slate-950",
    icon: XCircle,
    iconColor: "text-red-400",
    bar: "bg-red-500",
  },
  NO_INFRACTION: {
    label: "SIN INFRACCIÓN / SIGA EL JUEGO",
    hex: "#10b981",
    banner: "border-emerald-500/40 bg-gradient-to-br from-emerald-950/60 to-slate-950",
    icon: CheckCircle2,
    iconColor: "text-emerald-400",
    bar: "bg-emerald-500",
  },
  INCONCLUSIVE: {
    label: "NO CONCLUYENTE",
    hex: "#f59e0b",
    banner: "border-amber-500/40 bg-gradient-to-br from-amber-950/50 to-slate-950",
    icon: AlertTriangle,
    iconColor: "text-amber-400",
    bar: "bg-amber-500",
  },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.split(" ");
  let line = "";
  let lineCount = 0;
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, y);
      line = words[i] + " ";
      y += lineHeight;
      lineCount++;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, y);
}

export function VerdictPanel({ analysis, cvGeometry }: VerdictPanelProps) {
  const [isExporting, setIsExporting] = useState(false);

  const style =
    DECISION_STYLES[analysis.verdict.decision] ?? DECISION_STYLES.INCONCLUSIVE;
  const Icon = style.icon;
  const confidencePct = Math.round(analysis.verdict.confidence * 100);

  const handleExportCard = async () => {
    setIsExporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 675;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Broadcast dark background
      ctx.fillStyle = "#070b12";
      ctx.fillRect(0, 0, 1200, 675);

      // Top accent bar
      ctx.fillStyle = style.hex;
      ctx.fillRect(0, 0, 1200, 8);

      // Header branding
      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 18px monospace";
      ctx.fillText("OFFSIDEVERDICT · SALA VOR · REGLAMENTO OFICIAL IFAB", 48, 52);

      // Decision Title
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 44px sans-serif";
      ctx.fillText(style.label, 48, 114);

      // Confidence pill
      ctx.fillStyle = style.hex;
      ctx.font = "bold 28px monospace";
      ctx.fillText(`CONFIANZA ${confidencePct}%`, 880, 110);

      // Try loading pass keyframe onto the left panel
      const passFile =
        analysis.timeline.frame_filenames[analysis.timeline.pass_frame_index] ??
        analysis.timeline.frame_filenames[0];
      const frameUrl = resolveFrameUrl(analysis.timeline.frames_base_url, passFile);

      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("CORS/Image load"));
          img.src = frameUrl;
        });
        ctx.drawImage(img, 48, 150, 660, 390);
        ctx.strokeStyle = style.hex;
        ctx.lineWidth = 3;
        ctx.strokeRect(48, 150, 660, 390);
      } catch {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(48, 150, 660, 390);
        ctx.fillStyle = "#64748b";
        ctx.font = "20px monospace";
        ctx.fillText("FRAME CLAVE ANALIZADO", 240, 350);
      }

      // Right column: Summary + CV Metric + IFAB Citation
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 18px sans-serif";
      ctx.fillText("DICTAMEN TÉCNICO", 740, 174);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "18px sans-serif";
      wrapCanvasText(ctx, analysis.verdict.summary, 740, 206, 412, 26, 6);

      if (cvGeometry?.offside_lines.margin_cm !== null && cvGeometry?.offside_lines.margin_cm !== undefined) {
        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 20px monospace";
        const m = cvGeometry.offside_lines.margin_cm;
        ctx.fillText(
          `MARGEN CV: ${m > 0 ? "+" : ""}${m.toFixed(1)} cm (${analysis.league_profile})`,
          740,
          395
        );
      }

      const firstRule = analysis.rule_citations[0];
      if (firstRule) {
        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 16px monospace";
        ctx.fillText(`${firstRule.rule_id} · ${firstRule.title}`, 740, 445);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "15px sans-serif";
        wrapCanvasText(ctx, firstRule.applied_reason, 740, 472, 412, 22, 4);
      }

      // Footer
      ctx.fillStyle = "#475569";
      ctx.font = "15px monospace";
      ctx.fillText(
        `${analysis.match_context.detected_competition} · ${analysis.match_context.attacking_team} vs ${analysis.match_context.defending_team}`,
        48,
        625
      );

      const link = document.createElement("a");
      link.download = `offsideverdict-${analysis.analysis_id.slice(0, 8)}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setIsExporting(false);
    }
  };

  const exceptions = [
    { label: "En campo propio", value: analysis.exceptions_checked.own_half },
    {
      label: "Saque de banda / meta / esquina",
      value: analysis.exceptions_checked.goal_kick_or_throw_in,
    },
    {
      label: "Juego deliberado del defensor",
      value: analysis.exceptions_checked.deliberate_play_by_defender,
    },
    {
      label: "Interferencia al portero",
      value: analysis.exceptions_checked.goalkeeper_interference,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Main VAR Verdict Card */}
      <div className={`rounded-2xl border p-5 shadow-xl ${style.banner}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-slate-400">
              DICTAMEN OFICIAL VAR IA
            </span>
            <div className="mt-1.5 flex items-center gap-2.5">
              <Icon className={`h-6 w-6 shrink-0 ${style.iconColor}`} />
              <h2 className="text-xl font-black tracking-tight text-white">
                {style.label}
              </h2>
            </div>
          </div>

          <div className="text-right">
            <span className="block font-mono text-[11px] text-slate-400">
              CONFIANZA
            </span>
            <span className="font-mono text-2xl font-bold text-white tabular-nums">
              {confidencePct}%
            </span>
          </div>
        </div>

        {/* Confidence Bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
          <div
            style={{ width: `${confidencePct}%` }}
            className={`h-full rounded-full ${style.bar}`}
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-200">
          {analysis.verdict.summary}
        </p>

        <div className="mt-3 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
          <strong className="text-slate-300">Nota técnica:</strong>{" "}
          {analysis.verdict.margin_note}
        </div>

        {/* Export Broadcast PNG Button */}
        <button
          type="button"
          onClick={handleExportCard}
          disabled={isExporting}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2 text-xs font-bold text-slate-100 transition hover:border-emerald-500/60 hover:bg-slate-800 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5 text-emerald-400" />
          {isExporting
            ? "Generando Tarjeta Broadcast..."
            : "Exportar Tarjeta Veredicto VAR (PNG 16:9)"}
        </button>
      </div>

      {/* Multi-Agent VOR Room Audit Card */}
      {analysis.vor_panel && analysis.vor_panel.mode === "multi_agent" && (
        <div className="rounded-2xl border border-sky-500/30 bg-[#0b1322] p-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Users className="h-4 w-4" />
              Sala VOR Multi-Agente
            </div>
            <span
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-black ${
                analysis.vor_panel.consensus === "UNANIMOUS"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : analysis.vor_panel.consensus === "SPLIT_REVIEW"
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-slate-800 text-slate-300"
              }`}
            >
              {analysis.vor_panel.consensus === "UNANIMOUS"
                ? "CONSENSO UNÁNIME"
                : analysis.vor_panel.consensus === "SPLIT_REVIEW"
                ? "REVISIÓN DIVIDIDA"
                : "AGENTE ÚNICO"}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            {analysis.vor_panel.avar_audit_notes}
          </p>

          {analysis.vor_panel.exceptions_flagged.length > 0 && (
            <ul className="mt-2.5 space-y-1 text-[11px] text-amber-200">
              {analysis.vor_panel.exceptions_flagged.map((flag, idx) => (
                <li key={idx}>• {flag}</li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap gap-2 font-mono text-[10px] text-slate-500">
            <span>VAR: {analysis.vor_panel.primary_provider}</span>
            {analysis.vor_panel.avar_provider && (
              <span>· AVAR: {analysis.vor_panel.avar_provider}</span>
            )}
          </div>
        </div>
      )}

      {/* Match Context */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Scale className="h-4 w-4 text-emerald-400" />
          Contexto Detectado
        </div>

        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <dt className="text-slate-500">Competición</dt>
            <dd className="mt-0.5 font-semibold text-slate-200">
              {analysis.match_context.detected_competition}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <dt className="text-slate-500">Protocolo Aplicado</dt>
            <dd className="mt-0.5 font-mono font-semibold text-emerald-300">
              {analysis.league_profile}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <dt className="text-slate-500">Equipo Atacante</dt>
            <dd className="mt-0.5 font-semibold text-slate-200">
              {analysis.match_context.attacking_team}
            </dd>
          </div>
          <div className="rounded-lg bg-slate-900/70 p-2.5">
            <dt className="text-slate-500">Equipo Defensor</dt>
            <dd className="mt-0.5 font-semibold text-slate-200">
              {analysis.match_context.defending_team}
            </dd>
          </div>
        </dl>

        {/* Exceptions Checklist */}
        <div className="mt-4 border-t border-slate-800 pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Excepciones Regla 11 Verificadas
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {exceptions.map((ex) => (
              <div
                key={ex.label}
                className="flex items-center justify-between rounded-md border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5"
              >
                <span className="text-slate-400">{ex.label}</span>
                <span
                  className={`font-mono font-bold ${
                    ex.value ? "text-amber-300" : "text-slate-500"
                  }`}
                >
                  {ex.value ? "SÍ" : "NO"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Official IFAB Rule Citations */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          <BookOpen className="h-4 w-4 text-sky-400" />
          Fundamento Reglamentario (IFAB Vigente)
        </div>

        <div className="space-y-3">
          {analysis.rule_citations.map((cite, idx) => (
            <div
              key={`${cite.rule_id}-${idx}`}
              className="rounded-xl border border-slate-800/90 bg-slate-900/50 p-3.5"
            >
              <div className="flex items-center gap-2">
                <span className="rounded bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
                  {cite.rule_id}
                </span>
                <span className="text-xs font-bold text-white">{cite.title}</span>
              </div>
              {cite.excerpt && (
                <p className="mt-2 border-l-2 border-slate-700 pl-2.5 text-xs italic text-slate-400">
                  “{cite.excerpt}”
                </p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-slate-200">
                {cite.applied_reason}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
