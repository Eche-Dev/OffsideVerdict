import asyncio
import base64
import json
import re
from pathlib import Path
from typing import Any

import httpx

from app.config import settings
from app.models.analysis import (
    AIProvider,
    AnalysisResponse,
    ExceptionsChecked,
    LeagueProfileId,
    MatchContext,
    NarrativeStep,
    RuleCitation,
    TimelineInfo,
    VerdictInfo,
)
from app.services.media import ExtractedMedia
from app.services.rules import build_rules_prompt_context


def _sample_frame_indices(total_frames: int, max_samples: int = 12) -> list[int]:
    if total_frames <= max_samples:
        return list(range(total_frames))
    step = (total_frames - 1) / (max_samples - 1)
    return sorted({round(i * step) for i in range(max_samples)})


def _build_system_prompt(
    league_profile: LeagueProfileId,
    media: ExtractedMedia,
    sampled_indices: list[int],
    user_notes: str | None,
) -> str:
    rules_context = build_rules_prompt_context(league_profile)
    notes_block = f"\nNOTAS DEL USUARIO: {user_notes.strip()}\n" if user_notes and user_notes.strip() else ""

    return f"""Eres un Árbitro VAR Internacional certificado por la FIFA y analista táctico profesional.
Tu tarea es analizar una jugada de fútbol {'en video (secuencia de frames)' if media.media_type == 'video' else 'en imagen estática'} y emitir un dictamen técnico riguroso basado EXCLUSIVAMENTE en las Reglas de Juego vigentes de la IFAB.

{rules_context}
{notes_block}
INFORMACIÓN DEL MEDIO:
- Tipo: {media.media_type}
- Total de frames disponibles: {len(media.frame_filenames)} (índices 0 a {len(media.frame_filenames) - 1})
- FPS de extracción: {media.fps}
- Índices de frames enviados en esta consulta: {sampled_indices}

REGLAS DE HONESTIDAD TÉCNICA:
1. Nunca inventes nombres de equipos, marcadores o hechos que no sean visibles. Si no distingues el club/liga, descríbelo por el color de camiseta (ej. "Equipo camiseta blanca").
2. Si el ángulo de cámara, la perspectiva o la resolución impiden asegurar la posición exacta, indícalo claramente, reduce `confidence` y usa `decision: "INCONCLUSIVE"` si no hay evidencia suficiente.
3. Recuerda: manos y brazos NO cuentan para fuera de juego (Regla 11.1).
4. Aplica estrictamente la Regla 11 vigente. NO apliques propuestas no aprobadas.
5. `pass_frame_index` y todos los `frame_index` de `narrative_steps` deben ser enteros entre 0 y {len(media.frame_filenames) - 1}.

DEVUELVE EXCLUSIVAMENTE UN OBJETO JSON VÁLIDO (sin markdown ni texto extra) con esta estructura exacta:
{{
  "match_context": {{
    "detected_competition": "string",
    "attacking_team": "string",
    "defending_team": "string",
    "camera_angle_quality": "good | moderate | poor"
  }},
  "pass_frame_index": 0,
  "verdict": {{
    "decision": "OFFSIDE | ONSIDE | INCONCLUSIVE",
    "confidence": 0.0,
    "summary": "string conciso en español",
    "margin_note": "string explicando limitaciones de perspectiva o margen estimado"
  }},
  "narrative_steps": [
    {{
      "step": 1,
      "title": "string",
      "frame_index": 0,
      "auto_pause": false,
      "description": "string en español"
    }}
  ],
  "rule_citations": [
    {{
      "rule_id": "IFAB-11.1",
      "title": "string",
      "excerpt": "string breve con la regla aplicable",
      "applied_reason": "string explicando cómo aplica a esta jugada concreta"
    }}
  ],
  "exceptions_checked": {{
    "own_half": false,
    "goal_kick_or_throw_in": false,
    "deliberate_play_by_defender": false,
    "goalkeeper_interference": false
  }}
}}"""


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            raise ValueError("La IA no devolvió un JSON válido.")
        return json.loads(match.group(0))


def _analyze_with_gemini(
    prompt: str,
    frame_paths: list[tuple[int, Path]],
) -> dict[str, Any]:
    if not settings.gemini_api_key:
        raise ValueError(
            "GEMINI_API_KEY no está configurada. Crea apps/api/.env a partir de .env.example y añade tu clave."
        )

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=settings.gemini_api_key)
    contents: list[Any] = [prompt]
    for idx, fpath in frame_paths:
        contents.append(f"Frame índice {idx}:")
        contents.append(
            types.Part.from_bytes(
                data=fpath.read_bytes(),
                mime_type="image/jpeg",
            )
        )

    response = client.models.generate_content(
        model=settings.gemini_model,
        contents=contents,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.2,
        ),
    )
    if not response.text:
        raise RuntimeError("Gemini devolvió una respuesta vacía.")
    return _extract_json_object(response.text)


async def _analyze_with_openrouter(
    prompt: str,
    frame_paths: list[tuple[int, Path]],
) -> dict[str, Any]:
    if not settings.openrouter_api_key:
        raise ValueError(
            "OPENROUTER_API_KEY no está configurada. Crea apps/api/.env a partir de .env.example y añade tu clave."
        )

    user_content: list[dict[str, Any]] = [{"type": "text", "text": prompt}]
    for idx, fpath in frame_paths:
        b64 = base64.b64encode(fpath.read_bytes()).decode("ascii")
        user_content.append({"type": "text", "text": f"Frame índice {idx}:"})
        user_content.append(
            {
                "type": "image_url",
                "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
            }
        )

    payload = {
        "model": settings.openrouter_model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "user", "content": user_content},
        ],
    }
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "OffsideVerdict VAR AI",
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        resp = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers=headers,
            json=payload,
        )
        if resp.status_code >= 400:
            raise RuntimeError(f"OpenRouter devolvió HTTP {resp.status_code}: {resp.text[:300]}")
        data = resp.json()

    content = data["choices"][0]["message"]["content"]
    return _extract_json_object(content)


def _clamp_index(idx: int, total: int) -> int:
    return max(0, min(int(idx), max(0, total - 1)))


async def run_referee_analysis(
    media: ExtractedMedia,
    league_profile: LeagueProfileId,
    provider: AIProvider,
    user_notes: str | None = None,
) -> AnalysisResponse:
    total = len(media.frame_filenames)
    sampled_indices = _sample_frame_indices(total, max_samples=12)
    frame_paths = [(idx, media.frames_dir / media.frame_filenames[idx]) for idx in sampled_indices]

    prompt = _build_system_prompt(league_profile, media, sampled_indices, user_notes)

    if provider == "gemini":
        last_exc: Exception | None = None
        raw_result = None
        provider_label = f"gemini:{settings.gemini_model}"
        for attempt in range(2):
            try:
                raw_result = _analyze_with_gemini(prompt, frame_paths)
                break
            except Exception as exc:
                last_exc = exc
                err_str = str(exc)
                is_transient = "503" in err_str or "UNAVAILABLE" in err_str or "429" in err_str
                if is_transient and attempt == 0:
                    await asyncio.sleep(2.0)
                    continue
                if is_transient and settings.openrouter_api_key:
                    raw_result = await _analyze_with_openrouter(prompt, frame_paths)
                    provider_label = f"openrouter:{settings.openrouter_model} (fallback)"
                    break
                raise
        if raw_result is None and last_exc is not None:
            raise last_exc
    else:
        raw_result = await _analyze_with_openrouter(prompt, frame_paths)
        provider_label = f"openrouter:{settings.openrouter_model}"

    pass_idx = _clamp_index(raw_result.get("pass_frame_index", 0), total)

    raw_steps = raw_result.get("narrative_steps") or []
    steps: list[NarrativeStep] = []
    for i, st in enumerate(raw_steps, start=1):
        steps.append(
            NarrativeStep(
                step=int(st.get("step", i)),
                title=str(st.get("title", f"Paso {i}")),
                frame_index=_clamp_index(st.get("frame_index", pass_idx), total),
                auto_pause=bool(st.get("auto_pause", False)),
                description=str(st.get("description", "")),
            )
        )
    if not steps:
        steps.append(
            NarrativeStep(
                step=1,
                title="Instante clave evaluado",
                frame_index=pass_idx,
                auto_pause=True,
                description=str(raw_result.get("verdict", {}).get("summary", "Análisis completado.")),
            )
        )

    citations = [
        RuleCitation(
            rule_id=str(c.get("rule_id", "IFAB-11.1")),
            title=str(c.get("title", "Regla 11 — El Fuera de Juego")),
            excerpt=str(c.get("excerpt", "")),
            applied_reason=str(c.get("applied_reason", "")),
        )
        for c in (raw_result.get("rule_citations") or [])
    ]

    return AnalysisResponse(
        analysis_id=media.analysis_id,
        provider_used=provider_label,
        media_type=media.media_type,
        league_profile=league_profile,
        match_context=MatchContext(**(raw_result.get("match_context") or {})),
        timeline=TimelineInfo(
            fps=media.fps,
            total_frames=total,
            pass_frame_index=pass_idx,
            frames_base_url=f"/media/{media.analysis_id}/frames",
            frame_filenames=media.frame_filenames,
        ),
        verdict=VerdictInfo(**(raw_result.get("verdict") or {
            "decision": "INCONCLUSIVE",
            "confidence": 0.5,
            "summary": "No se pudo emitir un veredicto definitivo.",
            "margin_note": "Revisa el ángulo de cámara o intenta con otro clip.",
        })),
        narrative_steps=steps,
        rule_citations=citations,
        exceptions_checked=ExceptionsChecked(**(raw_result.get("exceptions_checked") or {})),
    )
