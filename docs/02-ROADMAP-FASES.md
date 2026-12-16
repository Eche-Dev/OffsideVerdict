# OffsideVerdict — Roadmap por Fases

Este documento define las 4 fases de construcción del proyecto para avanzar de forma ordenada, validando cada capa antes de pasar a la siguiente.

---

## Fase 1: MVP Funcional — Análisis Frame-a-Frame + IA Arbitral + Reglamento IFAB
**Objetivo:** Tener una aplicación web completa y usable donde el usuario sube una imagen o un clip de video corto, la IA analiza la jugada paso a paso con base en el reglamento oficial de la IFAB, y devuelve una experiencia interactiva estilo *VAR Storytelling* con control frame a frame.

### Entregables
- [x] Estructura de monorepo limpia (`apps/web` en Next.js + `apps/api` en FastAPI + `data/rules` con reglamento IFAB).
- [x] Base de conocimiento estructurada de la **Regla 11 de la IFAB (Fuera de Juego)**, excepciones y criterios de ligas (UEFA/FIFA, Premier League, LaLiga).
- [x] Endpoint de subida de imagen o video corto + extracción de frames con `FFmpeg`.
- [x] Integración con **Gemini API** (análisis multimodal de video/frames: detección del momento del pase, equipos/liga visibles, explicación técnica) y soporte opcional para **OpenRouter** (segunda opinión / Sala VOR).
- [x] Interfaz web profesional tema Broadcast VAR (oscuro, alta legibilidad):
  - Zona de carga drag-and-drop (video o imagen) + selector de criterio de liga.
  - Reproductor **frame a frame** con *auto-pause* en el momento del pase, cámara lenta y botones ±1 frame.
  - Narrativa interactiva paso a paso (Contexto → Instante del pase → Análisis reglamentario → Veredicto).
  - Tarjeta de **Veredicto Oficial** con nivel de confianza y citas exactas de la Regla 11 IFAB.

### Criterio de Cierre de Fase 1
Un usuario puede subir un video o captura de una jugada de fútbol, ver el reproductor pausarse en el momento clave y leer un dictamen técnico estructurado con reglas oficiales citadas.

---

## Fase 2: Visión por Computadora Real (YOLO + Pose + Perspectiva)
**Objetivo:** Pasar de un análisis puramente visual/semántico a **medición geométrica real** optimizada para la GTX 1650 (4 GB VRAM).

### Entregables
- [x] Pipeline Python con `YOLO11n-pose` en CUDA FP16 (GTX 1650) para detectar jugadores y esqueletos.
- [x] Clasificación automática de equipos por color de camiseta (K-Means en torso excluyendo césped).
- [x] `YOLO11-Pose` filtrado por Regla 11.1 IFAB para detectar puntos anatómicos válidos (cabeza, hombro, cadera, rodilla, pie) e ignorar brazos/manos.
- [x] Módulo de **Calibración / Homografía**:
  - Proyección en perspectiva con matriz homográfica (`cv2.getPerspectiveTransform`).
  - **Modo Operador VAR** en frontend: permite al usuario arrastrar 4 puntos de referencia del césped, cambiar dirección de ataque, intercambiar equipos, elegir jugadores/frame del pase y recalcular al instante (`POST /api/recalibrate`).
- [x] Trazado de **línea defensiva azul y línea atacante roja** con corrección de perspectiva y drop-lines verticales sobre el SVG del visor, más cálculo de margen estimado en centímetros según el protocolo vigente de la liga.

### Criterio de Cierre de Fase 2
El sistema traza líneas de fuera de juego geométricamente coherentes con la perspectiva del campo sobre el frame del pase y permite al usuario ajustar la calibración en tiempo real.

---

## Fase 3: Reconstrucción VAR 3D (Estilo SAOT)
**Objetivo:** Transformar las coordenadas 2D proyectadas en una escena **3D interactiva** similar a la Tecnología Semiautomatizada de la FIFA/UEFA.

### Entregables
- [x] Proyección de jugadores (pose + posición en metros) y balón a coordenadas del campo 3D ($105\text{m} \times 68\text{m}$).
- [x] Visor interactivo en **React Three Fiber (Three.js)**:
  - Campo 3D reglamentario con franjas de césped, áreas y portería 3D.
  - Maniquíes 3D articulados diferenciados por color de camiseta (con brazos semitransparentes excluidos por Regla 11.1).
  - Muros verticales translúcidos SAOT (defensor azul + atacante rojo) y resaltado de la parte del cuerpo adelantada.
  - Controles de cámara libre (`Línea SAOT`, `Vista TV`, `Cenital 2D`, `Órbita 360° Libre`) y `Vista Dividida (TV + 3D)`.
- [x] Selector de **Protocolo VAR Vigente por Liga**: conmutar en vivo entre protocolos oficiales activos (UEFA/FIFA/LaLiga SAOT al milímetro vs. Premier League SAOT con banda de tolerancia ~5 cm vs. IFAB Estándar).
- [x] Cono de visión 3D del portero para jugadas de interferencia posicional (Regla 11.2).

### Criterio de Cierre de Fase 3
Cada jugada analizada puede inspeccionarse tanto en vista TV anotada como en un visor 3D rotatorio sincronizado con el veredicto.

---

## Fase 4: Enlaces Externos, Ligas Oficiales, Multi-Infracción y Exportación
**Objetivo:** Llevar la aplicación a nivel producto completo, listo para compartir y escalar.

### Entregables
- [x] Ingesta directa por **URL** (YouTube, X, TikTok, clips web) con `yt-dlp` y selector de recorte temporal (`start_sec` + `duration_sec`, `POST /api/analyze-url`).
- [x] **Sala VOR Multi-Agente (Gemini + OpenRouter):** Árbitro Principal VAR + AVAR Auditor independiente que busca excepciones omitidas y reporta consenso (`UNANIMOUS` vs `SPLIT_REVIEW`).
- [x] Ampliación reglamentaria oficial vigente más allá del fuera de juego: **Regla 12 IFAB** (mano punible, faltas, DOGSO y Protocolo VAR en `data/rules/ifab_law12_fouls_handball.json`).
- [x] **Exportador Broadcast:** Descarga en 1 clic de tarjeta PNG 16:9 (1200×675) lista para redes sociales con frame clave, veredicto, margen CV y cita oficial IFAB.
- [ ] Integración opcional futura: API de datos de fútbol en vivo (escudos/plantillas) y persistencia en Supabase (`PostgreSQL` + `pgvector` + Storage) para despliegue multiusuario en producción.
