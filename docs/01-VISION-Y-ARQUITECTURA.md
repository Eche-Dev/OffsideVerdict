# OffsideVerdict — Visión, Arquitectura y Diseño del Sistema

## 1. Visión del Producto
**OffsideVerdict** es una plataforma web interactiva de análisis arbitral y táctico asistido por Inteligencia Artificial y Visión por Computadora (**VAR + Árbitro IA**).

A diferencia de los artículos estáticos de *scrollytelling* que analizan una sola jugada prefabricada con diagramas fijos, **OffsideVerdict** permite al usuario **subir un video, una imagen o pegar un enlace** de cualquier jugada polémica para:
1. Analizar el metraje real **frame a frame**.
2. Identificar automáticamente la **liga, los equipos y el contexto reglamentario**.
3. Trazar líneas de fuera de juego con **corrección de perspectiva** (homografía) y reconstruir la jugada en un **visor 3D interactivo estilo SAOT** (Tecnología Semiautomatizada de Fuera de Juego).
4. Emitir un **veredicto técnico trazable**, con pausas automáticas en el instante exacto del pase (*auto-pause*), respaldado por citas literales de las **Reglas de Juego oficiales de la IFAB** y criterios específicos de cada liga.

---

## 2. Principios de Diseño (Inspiración Broadcast Pro + Storytelling)
- **Evidencia primero, veredicto después:** Toda conclusión debe ser verificable visualmente sobre el frame exacto del golpeo.
- **Narrativa guiada (*Scrollytelling*):** Entrada rápida → contexto de la jugada → pausa automática en el frame del pase → superposición de líneas 2D/3D → veredicto con fundamento reglamentario.
- **Honestidad técnica (Índice de Confianza):** Si la calidad del video, el ángulo de cámara o una oclusión impiden precisión milimétrica, el sistema **no inventa**: reporta el margen de error estimado y habilita calibración asistida por el usuario.
- **Rigor reglamentario estricto (Solo Reglas Vigentes):** OffsideVerdict aplica **exclusivamente** las Reglas de Juego oficiales vigentes de la **IFAB** y protocolos VAR/SAOT actualmente en vigor en cada competición. No se incluyen propuestas experimentales ni reglas no aprobadas (como la propuesta "Ley Wenger", que no está vigente en el reglamento IFAB).
- **Control manual ("Modo Operador VAR"):** El usuario siempre puede mover ±1 frame el punto de pase o ajustar puntos de referencia del campo para recalcular las líneas y el 3D al instante.

---

## 3. Arquitectura Híbrida de 4 Capas

Un LLM multimodal (VLM) por sí solo entiende muy bien el contexto del partido, pero **no tiene precisión geométrica de píxeles** para trazar líneas en perspectiva sin alucinar. Por eso, OffsideVerdict combina **Visión por Computadora clásica/especializada** con **Modelos Multimodales y RAG Reglamentario**.

```mermaid
flowchart TD
    U["Usuario (Video / Imagen / URL)"] --> C1["Capa 1: Ingesta y Extracción (FFmpeg / yt-dlp)"]
    C1 --> C2["Capa 2: Visión por Computadora (Python / YOLO / Pose / Homografía)"]
    C1 --> C3["Capa 3: IA Arbitral (Gemini + OpenRouter + RAG IFAB)"]
    C2 -- "Coordenadas 2D/3D, Esqueletos y Punto de Fuga" --> C3
    C2 -- "Geometría de Jugadores y Campo" --> C4["Capa 4: Visor VAR 2D/3D + Storytelling (Next.js + Three.js)"]
    C3 -- "Frame del Pase, Equipos, Veredicto y Citas IFAB" --> C4
```

### Capa 1: Ingesta y Extracción de Frames
- **Entradas soportadas:** Archivos de video (`.mp4`, `.mov`, `.webm`), imágenes (`.jpg`, `.png`, `.webp`) y URLs externas (YouTube, X/Twitter, TikTok en Fase 4 vía `yt-dlp`).
- **Procesamiento:** `FFmpeg` normaliza el clip, extrae metadatos (FPS exactos, resolución) y genera una secuencia de frames navegables con precisión de 1 frame.

### Capa 2: Motor de Visión por Computadora (Precisión Geométrica)
Ejecutado en el backend Python (`FastAPI`):
- **Detección y Tracking:** `YOLO11` + `ByteTrack` para detectar jugadores, portero y balón; agrupación automática de equipos por color dominante de camiseta (clustering K-Means en espacio HSV/Lab).
- **Estimación de Pose (Esqueleto):** `YOLO11-Pose` para ubicar las **partes del cuerpo válidas para marcar gol** según la Regla 11 de la IFAB (cabeza, hombro/axila, torso, rodilla, punta del pie), descartando brazos y manos.
- **Calibración de Cámara (Homografía):** Detección de líneas del césped (área penal, línea de meta, franjas de corte) para calcular la matriz de homografía y el **punto de fuga**, permitiendo proyectar:
  - Líneas de fuera de juego en perspectiva real sobre la vista TV.
  - Coordenadas reales $(X, Y)$ en metros sobre un campo reglamentario ($105\text{m} \times 68\text{m}$) para el visor 3D.

### Capa 3: Motor de IA Arbitral y Documentación Oficial
- **Gemini API (Multimodal / Video Nativo):**
  - Identifica el *frame exacto del primer contacto del pase* (kick-point).
  - Reconoce liga, equipos, marcador y dorsales visibles.
  - Evalúa factores contextuales: saque de banda/meta/esquina (excepciones de fuera de juego), campo propio, juego deliberado vs. desvío defensivo, e interferencia al adversario.
- **Base de Conocimiento Oficial (RAG):**
  - Reglas de Juego oficiales de la **IFAB** (en especial **Regla 11: El Fuera de Juego**, **Regla 12: Faltas y Conducta Incorrecta**, y **Protocolo VAR**).
  - Anexos y criterios de ligas (UEFA/FIFA SAOT, Premier League con margen de tolerancia de 5 cm, LaLiga, etc.).
- **OpenRouter (Sala VOR Multi-Agente):**
  - Permite enrutar o contrastar modelos distintos (ej. Árbitro Principal + AVAR revisor de excepciones) para reducir falsos positivos y auditar el veredicto antes de mostrarlo.

### Capa 4: Frontend Interactivo y Visor VAR 3D
Construido con **Next.js (App Router) + Tailwind CSS + React Three Fiber (Three.js)**:
- **Reproductor Frame-a-Frame:** Controles de reproducción lenta (0.1x, 0.25x, 0.5x), paso ±1 frame, lupa de precisión y *auto-pause* en momentos clave.
- **Vista TV Anotada:** Overlay en Canvas/SVG sincronizado con líneas en perspectiva, etiquetas de jugadores y distancia calculada.
- **Vista 3D SAOT:** Escena 3D rotatoria con maniquíes articulados, plano vertical translúcido del penúltimo defensor y cámara libre.
- **Panel de Veredicto y Reglas:** Tarjeta de decisión oficial (`FUERA DE JUEGO`, `GOL VÁLIDO`, `REVISIÓN REQUERIDA`), explicación paso a paso y citas exactas de la IFAB.

---

## 4. Stack Tecnológico y Consideraciones de Hardware

### Stack Elegido
| Capa | Tecnología | Rol |
| :--- | :--- | :--- |
| **Frontend** | Next.js (TypeScript), Tailwind CSS, Canvas/SVG, React Three Fiber (Three.js) | UI profesional, reproductor frame a frame, visor 3D y storytelling |
| **Backend / CV** | Python 3.11+, FastAPI, OpenCV, FFmpeg, Ultralytics (`YOLO11`), `yt-dlp` | Procesamiento de video, CV, orquestación de IA y RAG |
| **IA / LLMs** | Gemini API (Google AI) + OpenRouter API | Análisis multimodal de video/frames, identificación de contexto y Sala VOR |
| **Persistencia / RAG** | Almacenamiento local/JSON en MVP → Supabase (`PostgreSQL` + `pgvector` + Storage) en producción | Historial de análisis, búsqueda semántica en reglamento IFAB |

### Optimización para Hardware Local (NVIDIA GTX 1650 — 4 GB VRAM)
El desarrollo local correrá sobre una **GTX 1650 (4 GB VRAM)**, lo cual es suficiente para ejecutar Visión por Computadora localmente si seguimos estas reglas:
- Usar modelos ligeros/eficientes de Ultralytics: **`yolo11n.pt` / `yolo11s.pt`** (detección) y **`yolo11n-pose.pt` / `yolo11s-pose.pt`** (esqueletos) en precisión **FP16 (`half=True`)**, que consumen ~1–1.8 GB de VRAM.
- Procesar **por lotes pequeños o frame a frame** alrededor de la ventana de interés (ej. ±15 frames alrededor del pase) en lugar de inferir todo el video a 60 fps.
- Liberar caché CUDA (`torch.cuda.empty_cache()`) entre etapas pesadas.
- Mantener la arquitectura desacoplada para que en producción (o si se desean modelos XL) el worker de CV pueda desplegarse en GPU cloud (Modal / RunPod) sin cambiar el frontend ni los contratos de API.

---

## 5. Funcionalidades Diferenciadoras ("Nivel Broadcast Pro")
1. **Selector de Protocolo VAR Vigente por Liga:** Evaluar la misma jugada según los protocolos oficiales actualmente activos:
   - *FIFA / UEFA / LaLiga / Serie A (SAOT Estándar):* medición al milímetro sin banda de tolerancia adicional.
   - *Premier League (SAOT + Banda de Tolerancia ~5 cm):* protocolo vigente de la Premier League/PGMOL que mantiene las "líneas gruesas" (~5 cm de beneficio al atacante si las líneas se solapan).
   - *IFAB Estándar (VAR tradicional sin SAOT):* aplicación directa de la Regla 11 IFAB.
2. **Modo Operador VAR (Calibración Asistida):** Permite al usuario corregir el frame exacto del pase o ajustar 4 puntos de referencia del césped para máxima precisión en videos amateurs o de ángulos complejos.
3. **Cono de Visión del Portero (3D):** Visualización de la línea de visión balón-portero para analizar interferencias posicionales.
4. **Exportación para Redes Sociales:** Generación de tarjeta/clip corto con el veredicto VAR, imagen 3D y cita de la regla IFAB listo para compartir.
5. **Sala VOR Multi-Agente:** Verificación cruzada entre geometría (CV), árbitro principal (IFAB) y AVAR (búsqueda de excepciones reglamentarias).
