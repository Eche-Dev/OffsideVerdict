"use client";

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Scale,
  XCircle,
} from "lucide-react";
import type { AnalysisResponse } from "@/lib/types";

interface VerdictPanelProps {
  analysis: AnalysisResponse;
}

const DECISION_STYLES = {
  OFFSIDE: {
    label: "FUERA DE JUEGO",
    badge: "bg-red-500/20 text-red-300 border-red-500/50",
    banner: "border-red-500/40 bg-gradient-to-br from-red-950/60 to-slate-950",
    icon: XCircle,
    iconColor: "text-red-400",
  },
  ONSIDE: {
    label: "HABILITADO / GOL VÁLIDO",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/50",
    banner: "border-emerald-500/40 bg-gradient-to-br from-emerald-950/60 to-slate-950",
    icon: CheckCircle2,
    iconColor: "text-emerald-400",
  },
  INCONCLUSIVE: {
    label: "NO CONCLUYENTE",
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/50",
    banner: "border-amber-500/40 bg-gradient-to-br from-amber-950/50 to-slate-950",
    icon: AlertTriangle,
    iconColor: "text-amber-400",
  },
};

export function VerdictPanel({ analysis }: VerdictPanelProps) {
  const style = DECISION_STYLES[analysis.verdict.decision];
  const Icon = style.icon;
  const confidencePct = Math.round(analysis.verdict.confidence * 100);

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
              <Icon className={`h-6 w-6 ${style.iconColor}`} />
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
            className={`h-full rounded-full ${
              analysis.verdict.decision === "OFFSIDE"
                ? "bg-red-500"
                : analysis.verdict.decision === "ONSIDE"
                ? "bg-emerald-500"
                : "bg-amber-500"
            }`}
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-200">
          {analysis.verdict.summary}
        </p>

        <div className="mt-3 rounded-lg border border-slate-800/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-400">
          <strong className="text-slate-300">Nota técnica:</strong>{" "}
          {analysis.verdict.margin_note}
        </div>
      </div>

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
