# Plan Técnico — Fase 1 (MVP Funcional)

Este documento detalla la arquitectura exacta, estructura de carpetas, contratos de API y pasos de implementación para completar la **Fase 1** de **OffsideVerdict**.

---

## 1. Estructura del Monorepo
```text
OffsideVerdict/
├── docs/                          # Documentación viva del proyecto
│   ├── 01-VISION-Y-ARQUITECTURA.md
│   ├── 02-ROADMAP-FASES.md
│   └── 03-PLAN-FASE-1-MVP.md
├── data/
│   └── rules/
│       └── ifab_law11_offside.json # Base estructurada oficial Regla 11 IFAB + criterios de ligas
├── apps/
│   ├── api/                       # Backend Python (FastAPI)
│   │   ├── app/
│   │   │   ├── main.py            # Entrada FastAPI + CORS + rutas estáticas de frames
│   │   │   ├── config.py          # Variables de entorno (GEMINI_API_KEY, OPENROUTER_API_KEY)
│   │   │   ├── models/
│   │   │   │   └── analysis.py    # Esquemas Pydantic (Veredicto, Keyframe, Cita IFAB)
│   │   │   ├── services/
│   │   │   │   ├── media.py       # Extracción de frames con FFmpeg / manejo de imágenes
│   │   │   │   ├── rules.py       # Buscador/loader de Regla 11 IFAB y criterios de liga
│   │   │   │   └── ai_referee.py  # Orquestador Gemini (video/frames) + OpenRouter (opcional)
│   │   │   └── routers/
│   │   │       └── analyze.py     # Endpoints /api/analyze, /api/rules, /api/health
│   │   ├── storage/               # Carpeta temporal (gitignored) para uploads y frames extraídos
│   │   ├── requirements.txt
│   │   └── .env.example
│   └── web/                       # Frontend Next.js (App Router + TypeScript + Tailwind)
│       ├── src/
│       │   ├── app/
│       │   │   ├── layout.tsx
│       │   │   ├── page.tsx       # Pantalla principal: Upload + Visor VAR + Storytelling
│       │   │   └── globals.css
│       │   ├── components/
│       │   │   ├── UploadZone.tsx        # Carga drag-and-drop (video/imagen) + selector de liga
│       │   │   ├── FramePlayer.tsx       # Reproductor frame-a-frame, ±1 frame, auto-pause, zoom
│       │   │   ├── VerdictPanel.tsx      # Tarjeta oficial VAR, confianza y citas IFAB
│       │   │   └── NarrativeTimeline.tsx # Línea narrativa interactiva sincronizada con frames
│       │   └── lib/
│       │       ├── api.ts         # Cliente HTTP hacia FastAPI
│       │       └── types.ts       # Tipos TypeScript espejo de Pydantic
│       ├── package.json
│       └── .env.example
└── README.md
```

---

## 2. Contrato de Datos del Análisis (JSON)
Tanto el backend como el frontend hablarán un contrato estricto para que en Fases 2 y 3 solo tengamos que **enriquecer** el objeto (añadiendo coordenadas CV y escena 3D) sin romper la interfaz:

```json
{
  "analysis_id": "uuid",
  "media_type": "video | image",
  "league_profile": "UEFA_FIFA_SAOT | PREMIER_LEAGUE_SAOT | LALIGA_SAOT | IFAB_STANDARD",
  "match_context": {
    "detected_competition": "UEFA Champions League (estimado)",
    "attacking_team": "Equipo camiseta blanca",
    "defending_team": "Equipo camiseta azul",
    "camera_angle_quality": "good | moderate | poor"
  },
  "timeline": {
    "fps": 30,
    "total_frames": 90,
    "pass_frame_index": 42,
    "frames_base_url": "/media/{analysis_id}/frames/"
  },
  "verdict": {
    "decision": "OFFSIDE | ONSIDE | INCONCLUSIVE",
    "confidence": 0.84,
    "summary": "El atacante se encuentra en posición de fuera de juego en el instante exacto del pase.",
    "margin_note": "Análisis visual sin calibración métrica (Fase 2 añadirá medición en cm)."
  },
  "narrative_steps": [
    {
      "step": 1,
      "title": "Contexto de la jugada",
      "frame_index": 10,
      "auto_pause": false,
      "description": "..."
    },
    {
      "step": 2,
      "title": "Instante exacto del pase (Kick-point)",
      "frame_index": 42,
      "auto_pause": true,
      "description": "..."
    },
    {
      "step": 3,
      "title": "Evaluación reglamentaria y veredicto",
      "frame_index": 42,
      "auto_pause": true,
      "description": "..."
    }
  ],
  "rule_citations": [
    {
      "rule_id": "IFAB-11.1",
      "title": "Posición de fuera de juego",
      "excerpt": "Cualquier parte de la cabeza, el cuerpo o los pies...",
      "applied_reason": "El hombro del atacante supera la línea del penúltimo defensor."
    }
  ],
  "exceptions_checked": {
    "own_half": false,
    "goal_kick_or_throw_in": false,
    "deliberate_play_by_defender": false,
    "goalkeeper_interference": false
  }
}
```

---

## 3. Endpoints de la Fase 1
- `GET /api/health` — Verifica estado del servidor, disponibilidad de `FFmpeg` y claves de API configuradas.
- `GET /api/rules` — Devuelve la base de reglas oficiales IFAB (Regla 11) y los perfiles de liga disponibles.
- `POST /api/analyze` — Recibe `file` (video o imagen), `league_profile` y `provider` (`gemini` o `openrouter`). Extrae frames, consulta la IA con el reglamento IFAB inyectado y devuelve el JSON de análisis completo.
- `GET /media/{analysis_id}/frames/{frame_name}` — Sirve los frames extraídos para navegación instantánea en el reproductor.

---

## 4. Lista de Tareas de Ejecución (Fase 1)
1. **Verificar entorno local:** comprobar versiones de `node`, `python` y `ffmpeg` instalados en la máquina.
2. **Crear base reglamentaria IFAB (`data/rules/ifab_law11_offside.json`):** incluir artículos oficiales de la Regla 11 (posición, infracción, partes válidas del cuerpo, excepciones y juego deliberado) + perfiles de tolerancia por liga.
3. **Construir Backend (`apps/api`):** FastAPI + extracción de frames con FFmpeg + servicio de análisis con Gemini API (y fallback/auditoría con OpenRouter) + pruebas locales.
4. **Construir Frontend (`apps/web`):** Next.js + interfaz estilo Broadcast VAR + reproductor frame a frame con *auto-pause* + línea narrativa interactiva + panel de veredicto con citas IFAB.
5. **Prueba end-to-end:** subir una imagen/video de prueba, verificar extracción de frames, respuesta estructurada de la IA y fluidez del reproductor.
