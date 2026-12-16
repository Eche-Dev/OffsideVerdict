# Plan Técnico — Fase 4 (Enlaces Externos, Regla 12 IFAB, Sala VOR Multi-Agente y Exportación Broadcast)

Este documento detalla la implementación de la **Fase 4** de **OffsideVerdict**, completando la plataforma a nivel producto integral.

---

## 1. Ingesta por Enlace Externo (`yt-dlp` + Recorte Temporal)
- Nuevo endpoint `POST /api/analyze-url` que acepta URLs de **YouTube, X/Twitter, TikTok o enlaces directos de video**.
- Permite indicar opcionalmente:
  - `start_sec` (segundo inicial de la jugada).
  - `duration_sec` (duración del recorte, por defecto `8 s`, máximo `15 s`).
- Descarga el clip con `yt-dlp` (limitando resolución a `<= 720p` para velocidad), recorta con `FFmpeg` (`imageio-ffmpeg`) y alimenta exactamente el mismo pipeline de extracción frame a frame, IA arbitral y geometría CV (`YOLO11-Pose` + 3D SAOT).

---

## 2. Ampliación Reglamentaria Oficial Vigente: Regla 12 IFAB + Protocolo VAR
- Nuevo archivo `data/rules/ifab_law12_fouls_handball.json` con reglas vigentes verificadas:
  - **Mano punible (Regla 12.1):** límite inferior de la axila, movimiento deliberado, ampliación antinatural del volumen corporal, y gol inmediato tras mano accidental (solo sancionable si es del propio anotador).
  - **Faltas e intensidad (Regla 12.1):** imprudencia (sin tarjeta), temeridad (amarilla), uso de fuerza excesiva (roja directa).
  - **DOGSO / Ocasión Manifiesta de Gol (Regla 12.3):** diferenciación dentro y fuera del área penal (disputa genuina del balón vs. agarre/empujón).
  - **Protocolo VAR:** intervención restringida a *error claro y manifiesto* o *incidente grave inadvertido* en las 4 categorías oficiales (Gol, Penal, Roja directa, Confusión de identidad).
- Nuevo selector de enfoque de análisis (`analysis_focus`):
  - `offside` — Fuera de Juego (Regla 11)
  - `handball_foul` — Mano, Faltas y Penales (Regla 12)
  - `full_var` — Revisión VAR Integral (Reglas 11 + 12 + Protocolo VAR)

---

## 3. Sala VOR Multi-Agente (Árbitro Principal + AVAR Auditor)
- Nuevo modo `vor_mode`: `single` (rápido, 1 llamada) o `multi_agent` (**Sala VOR Multi-Agente**):
  1. **Árbitro Principal VAR:** evalúa los frames y emite el dictamen inicial con citas IFAB.
  2. **AVAR (Revisor de Excepciones):** recibe el dictamen inicial junto con el frame del pase y busca específicamente excepciones omitidas (campo propio, saque de banda/meta/esquina, juego deliberado, posición natural del brazo, limitaciones de ángulo). Si ambos proveedores (Gemini y OpenRouter) están configurados, usa el **proveedor alternativo** para lograr diversidad real de modelos.
  3. Devuelve `vor_panel` con dictamen principal, auditoría del AVAR y estado de consenso (`UNANIMOUS` o `SPLIT_REVIEW`).

---

## 4. Exportador Broadcast (Tarjeta PNG 16:9 para Redes)
- Botón **"Exportar Tarjeta VAR (PNG)"** en el panel de veredicto:
  - Renderiza en cliente mediante HTML5 Canvas una tarjeta **1200×675 (16:9)** con estética Broadcast profesional: sello oficial del veredicto (`FUERA DE JUEGO`, `GOL VÁLIDO`, `PENAL / INFRACCIÓN`, `NO CONCLUYENTE`), frame clave de la jugada, porcentaje de confianza, margen CV en cm (si existe), cita oficial IFAB y marca `OFFSIDEVERDICT VAR`.
  - Descarga directa en 1 clic lista para publicar en X, Instagram o TikTok.
