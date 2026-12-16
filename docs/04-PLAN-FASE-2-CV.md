# Plan Técnico — Fase 2 (Visión por Computadora + Perspectiva + Modo Operador VAR)

Este documento detalla la implementación de la **Fase 2** de **OffsideVerdict**: medición geométrica real sobre tu **NVIDIA GTX 1650 (4 GB VRAM)** con `YOLO11-Pose`, clasificación de equipos, homografía / perspectiva y calibración asistida (*Modo Operador VAR*).

---

## 1. Arquitectura del Motor CV (`apps/api/app/services/cv_engine.py`)
Optimizado específicamente para **GTX 1650 (4 GB VRAM)**:
- **Modelo principal:** `yolo11n-pose.pt` (detección de personas + 17 keypoints COCO en una sola pasada, ~1.1 GB VRAM en `FP16` sobre CUDA; fallback automático a CPU si CUDA no está disponible).
- **Filtro reglamentario IFAB Regla 11.1:**
  - **Keypoints válidos para fuera de juego:** nariz (`0`), ojos (`1,2`), orejas (`3,4`), hombros (`5,6`), caderas (`11,12`), rodillas (`13,14`) y tobillos/pies (`15,16`).
  - **Keypoints excluidos explícitamente:** codos (`7,8`) y muñecas/manos (`9,10`), cumpliendo la Regla 11.1 (brazos y manos no cuentan).
- **Clasificación automática de equipos:**
  - Extrae el parche de torso (entre hombros y caderas) de cada jugador detectado.
  - Descarta píxeles verdes del césped en espacio HSV.
  - Agrupa los jugadores en **2 equipos** (`team_a`, `team_b`) usando K-Means en espacio Lab/RGB con NumPy puro, y guarda el color hex promedio de cada camiseta para renderizar etiquetas fieles.
- **Proyección en perspectiva (Homografía y Punto de Fuga):**
  - Permite **Calibración Asistida (Modo Operador VAR)**: el usuario (o valores por defecto sobre la zona de juego) puede ajustar **4 puntos de referencia de un rectángulo del césped** (por ejemplo, el área penal o 2 líneas paralelas del césped + 2 líneas transversales) y la dirección de ataque (`right` o `left`).
  - Con `cv2.findHomography` se proyecta cada keypoint válido del atacante y del penúltimo defensor al plano cenital 2D (en metros), se encuentra:
    - El **penúltimo defensor** (punto más atrasado del equipo defensor en dirección a su portería).
    - El **atacante más adelantado** (punto válido más cercano a la línea de meta rival).
  - Se reproyectan hacia la vista TV:
    - **Línea defensiva azul** (en perspectiva real siguiendo el punto de fuga del campo).
    - **Línea atacante roja** (paralela en el plano del campo, proyectada en perspectiva).
    - **Línea de proyección vertical (drop-line)** desde la parte del cuerpo válida (ej. hombro o pie) hasta el césped, estilo VAR oficial.
  - Se calcula la **distancia en centímetros** y el dictamen geométrico aplicando el **protocolo de liga vigente** (ej. `0 cm` en UEFA/FIFA/LaLiga vs. `5 cm` de tolerancia en Premier League).

---

## 2. Nuevos Contratos y Endpoints
### Extensión en `AnalysisResponse`
- `cv_geometry: CVGeometryResult | None` — Se calcula automáticamente sobre el `pass_frame_index` al analizar una jugada:
  - `image_width`, `image_height`
  - `device_used` (`cuda:0 (GTX 1650)` o `cpu`)
  - `attack_direction` (`right | left`)
  - `calibration_quad`: 4 puntos normalizados `[0..1]` (`top_left`, `top_right`, `bottom_right`, `bottom_left`) que definen un plano rectangular del campo en perspectiva.
  - `players`: lista de jugadores detectados con `id`, `bbox`, `team` (`attacker | defender`), `jersey_color`, `valid_keypoints`, `leading_point` (punto más adelantado válido según Regla 11.1) y `ground_point`.
  - `offside_lines`: coordenadas en píxeles normalizados de la línea defensiva azul, la línea atacante roja, la línea vertical (drop-line) y el margen geométrico estimado (`margin_cm`, `geometric_decision`).

### Nuevo Endpoint Interactivo (Modo Operador VAR)
- `POST /api/recalibrate`:
  - Recibe `analysis_id`, `frame_index` (permite mover ±1 frame el kick-point), `attack_direction`, `calibration_quad` (los 4 puntos ajustados por el usuario), `defender_team` (`team_a | team_b`), `league_profile` y opcionalmente `selected_defender_id` / `selected_attacker_id`.
  - Recalcula en **< 150 ms** sobre la GTX 1650 la detección/homografía y devuelve el nuevo `CVGeometryResult` actualizado para redibujar las líneas al instante sin volver a llamar al LLM.

---

## 3. Interfaz "Modo Operador VAR" en Frontend
En [FramePlayer.tsx](file:///d:/ADEV/ProyectosVScode/OffsideVerdict/apps/web/src/components/FramePlayer.tsx):
- **Capa SVG sincronizada** sobre el video/imagen con:
  - Cajas sutiles y puntos anatómicos válidos (sin brazos/manos).
  - **Línea defensiva azul** y **línea atacante roja** trazadas en perspectiva real.
  - **Drop-line vertical** desde el hombro/pie/rodilla más adelantado hasta el césped.
  - Etiqueta flotante con distancia estimada (ej. `+14 cm FUERA DE JUEGO` o `HABILITADO — Dentro de tolerancia 5 cm Premier League`).
- **Botón "Modo Operador VAR":**
  - Activa 4 nodos arrastrables sobre el césped para alinear la homografía con las líneas del área o del corte del césped.
  - Permite cambiar dirección de ataque (`←` / `→`), intercambiar qué equipo ataca/defiende, elegir manualmente qué frame usar como *kick-point* y recalcular al instante vía `POST /api/recalibrate`.
