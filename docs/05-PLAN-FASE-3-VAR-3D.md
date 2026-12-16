# Plan Técnico — Fase 3 (Reconstrucción VAR 3D Estilo SAOT)

Este documento detalla la implementación de la **Fase 3** de **OffsideVerdict**: transformar las coordenadas métricas proyectadas en Fase 2 (`cv_geometry`) en una **escena 3D interactiva estilo SAOT (Tecnología Semiautomatizada de Fuera de Juego)** construida con **Three.js + React Three Fiber**.

---

## 1. Arquitectura de la Escena 3D (`apps/web/src/components/Var3DViewer.tsx`)
La escena 3D utiliza un sistema de coordenadas métricas consistente con el plano calibrado de la Fase 2:
- **Eje `X` (metros):** profundidad del campo hacia la portería (alineado con `pitch_x_m`).
- **Eje `Z` (metros):** ancho lateral del campo (alineado con `pitch_y_m`).
- **Eje `Y` (metros):** altura vertical sobre el césped (`0.0 m` = césped, `1.78 m` = estatura media del maniquí 3D).

### Elementos Renderizados
1. **Campo 3D Reglamentario:**
   - Césped con franjas de corte alternadas (estética Broadcast UEFA/FIFA).
   - Líneas blancas reglamentarias: área grande (`16.5 m × 40.32 m`), área pequeña (`5.5 m × 18.32 m`), punto de penalti (`11 m`) y portería 3D (`7.32 m × 2.44 m`) orientada según `attack_direction`.
2. **Maniquíes 3D Articulados (Estilo SAOT):**
   - Cada jugador detectado en `cv_geometry.players` se reconstruye con cabeza, torso, piernas, pies y brazos (estos últimos semitransparentes para recordar visualmente que **no cuentan según la Regla 11.1 IFAB**).
   - Coloreados con el `jersey_color` real extraído de su camiseta + aro luminoso en el césped diferenciando **Defensor (azul cielo)** vs. **Atacante (rojo)**.
   - El **atacante de referencia** y el **penúltimo defensor** resaltan su parte del cuerpo más adelantada (`leading_part_name`) con un marcador luminoso y una línea vertical al césped.
3. **Muros Verticales SAOT y Banda de Tolerancia Vigente:**
   - **Muro vertical azul translúcido:** plano exacto sobre `pitch_x_m` del penúltimo defensor.
   - **Muro vertical rojo translúcido:** plano sobre `pitch_x_m` del atacante más adelantado.
   - **Banda de tolerancia Premier League (~5 cm):** cuando se selecciona `PREMIER_LEAGUE_SAOT`, se renderiza una franja ámbar de `0.05 m` delante del plano defensivo para mostrar visualmente si el atacante entra en la zona de beneficio vigente.
4. **Cono de Visión 3D del Portero (Interferencia Posicional — Regla 11.2):**
   - Toggle interactivo que proyecta un volumen translúcido desde la posición del balón/pase hacia el arco/portero para evaluar visualmente si un atacante en posición adelantada obstruye su línea de visión.

---

## 2. Controles Interactivos del Visor 3D
- **Presets de Cámara Broadcast (animación suave):**
  - `Línea de Fuera de Juego` (vista lateral rasante alineada con el muro SAOT, estilo Mundial/Champions).
  - `Vista TV` (ángulo elevado clásico de transmisión).
  - `Cenital 2D` (vista superior táctica).
  - `Órbita 360°` (arrastrar para rotar, rueda para zoom, clic derecho para pan).
- **Selector en Vivo de Protocolo VAR Vigente:**
  - Permite alternar sin recargar entre **UEFA / FIFA SAOT (0 cm)**, **Premier League SAOT (~5 cm)**, **LaLiga SAOT (0 cm)** e **IFAB Estándar**, recalculando en vivo el dictamen geométrico y mostrando/ocultando la banda de 5 cm.
- **Modos de Visualización en [page.tsx](file:///d:/ADEV/ProyectosVScode/OffsideVerdict/apps/web/src/app/page.tsx):**
  - `Vista TV (Frame + CV)`
  - `Reconstrucción 3D (SAOT)`
  - `Vista Dividida (TV + 3D)` para comparar la jugada real y su reconstrucción 3D lado a lado.
