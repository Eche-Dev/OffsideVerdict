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
} from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch(`${API_BASE_URL}/api/health`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("No se pudo conectar con la API de OffsideVerdict.");
  }
  return res.json();
}

export async function fetchRules(): Promise<RulesPayload> {
  const res = await fetch(`${API_BASE_URL}/api/rules`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("No se pudieron cargar las reglas IFAB.");
  }
  return res.json();
}

export async function analyzeMedia(params: {
  file: File;
  leagueProfile: LeagueProfileId;
  provider: AIProvider;
  analysisFocus: AnalysisFocus;
  vorMode: VorMode;
  userNotes?: string;
}): Promise<AnalysisResponse> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("league_profile", params.leagueProfile);
  form.append("provider", params.provider);
  form.append("analysis_focus", params.analysisFocus);
  form.append("vor_mode", params.vorMode);
  if (params.userNotes?.trim()) {
    form.append("user_notes", params.userNotes.trim());
  }

  const res = await fetch(`${API_BASE_URL}/api/analyze`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    let message = `Error HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) message = errBody.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return res.json();
}

export async function analyzeUrl(
  payload: AnalyzeUrlRequest
): Promise<AnalysisResponse> {
  const res = await fetch(`${API_BASE_URL}/api/analyze-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let message = `Error HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) message = errBody.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return res.json();
}

export async function recalibrateGeometry(
  payload: RecalibrateRequest
): Promise<CVGeometryResult> {
  const res = await fetch(`${API_BASE_URL}/api/recalibrate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    let message = `Error HTTP ${res.status}`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) message = errBody.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }

  return res.json();
}

export function resolveFrameUrl(baseUrl: string, filename: string): string {
  if (baseUrl.startsWith("http://") || baseUrl.startsWith("https://")) {
    return `${baseUrl}/${filename}`;
  }
  return `${API_BASE_URL}${baseUrl}/${filename}`;
}
