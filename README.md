# OffsideVerdict

Plataforma web de análisis arbitral y táctico asistido por Inteligencia Artificial y Visión por Computadora (**VAR + Árbitro IA**).

Permite subir videos o imágenes de jugadas polémicas de fútbol para analizarlas **frame a frame**, trazar líneas de fuera de juego con corrección de perspectiva, reconstruir la jugada en un **visor 3D estilo SAOT** y emitir un veredicto técnico respaldado por las **Reglas de Juego oficiales de la IFAB**.

---

## Documentación del Proyecto
Toda la planificación técnica y el roadmap están documentados para mantener el control a medida que crece el proyecto:

1. [Visión, Arquitectura y Diseño del Sistema](docs/01-VISION-Y-ARQUITECTURA.md) — Arquitectura híbrida de 4 capas, optimización para GPU local (GTX 1650) y funcionalidades Broadcast Pro.
2. [Roadmap por Fases](docs/02-ROADMAP-FASES.md) — Plan progresivo en 4 fases (MVP → Visión por Computadora → VAR 3D → Links/Exportación).
3. [Plan Técnico — Fase 1 (MVP)](docs/03-PLAN-FASE-1-MVP.md) — Estructura del monorepo, contratos JSON, endpoints y checklist de implementación.
4. [Plan Técnico — Fase 2 (Visión por Computadora)](docs/04-PLAN-FASE-2-CV.md) — `YOLO11-Pose`, clasificación de equipos, homografía y Modo Operador VAR.
5. [Plan Técnico — Fase 3 (VAR 3D SAOT)](docs/05-PLAN-FASE-3-VAR-3D.md) — Escena interactiva Three.js / React Three Fiber, muros verticales SAOT, cono de visión del portero y selector de protocolos vigentes.
6. [Plan Técnico — Fase 4 (Producto Completo)](docs/06-PLAN-FASE-4-PRODUCTO.md) — Ingesta por URL (`yt-dlp`), Regla 12 IFAB (manos/faltas), Sala VOR Multi-Agente y Exportador Broadcast PNG.

---

## Stack Principal
- **Frontend:** Next.js (TypeScript), Tailwind CSS, Canvas/SVG, React Three Fiber (Three.js).
- **Backend y Visión por Computadora:** Python (FastAPI), FFmpeg, OpenCV, Ultralytics (`YOLO11` + `YOLO11-Pose`).
- **IA Arbitral y Reglas:** Gemini API + OpenRouter API + Base oficial de Reglas de Juego IFAB.
