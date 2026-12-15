"use client";

import { PauseCircle, PlayCircle } from "lucide-react";
import type { NarrativeStep } from "@/lib/types";

interface NarrativeTimelineProps {
  steps: NarrativeStep[];
  currentFrame: number;
  onSelectFrame: (frameIndex: number) => void;
}

export function NarrativeTimeline({
  steps,
  currentFrame,
  onSelectFrame,
}: NarrativeTimelineProps) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Secuencia Narrativa Frame a Frame
        </h3>
        <span className="font-mono text-xs text-slate-500">
          Haz clic en un paso para saltar al frame
        </span>
      </div>

      <div className="space-y-3">
        {steps.map((step) => {
          const isActive = currentFrame === step.frame_index;
          return (
            <button
              key={step.step}
              type="button"
              onClick={() => onSelectFrame(step.frame_index)}
              className={`w-full rounded-xl border p-4 text-left transition ${
                isActive
                  ? "border-emerald-500/60 bg-emerald-500/10"
                  : "border-slate-800/80 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-900/80"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                      isActive
                        ? "bg-emerald-500 text-slate-950"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {step.step}
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {step.title}
                  </span>
                </div>

                <div className="flex items-center gap-2 font-mono text-[11px]">
                  {step.auto_pause ? (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-amber-300">
                      <PauseCircle className="h-3 w-3" />
                      Auto-pause
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <PlayCircle className="h-3 w-3" />
                      Flujo
                    </span>
                  )}
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">
                    Frame #{step.frame_index + 1}
                  </span>
                </div>
              </div>

              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                {step.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
