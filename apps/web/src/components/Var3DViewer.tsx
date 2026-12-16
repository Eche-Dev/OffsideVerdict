"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Box, Camera, Eye, Layers, ShieldAlert } from "lucide-react";
import type {
  CVGeometryResult,
  DetectedPlayer,
  LeagueProfile,
  LeagueProfileId,
} from "@/lib/types";

interface Var3DViewerProps {
  cvGeometry: CVGeometryResult | null;
  leagueProfiles: LeagueProfile[];
  initialLeagueProfile: LeagueProfileId;
}

type CameraPreset = "saot_line" | "tv" | "top_down" | "free";

const PART_HEIGHT_M: Record<string, number> = {
  cabeza: 1.72,
  ojo_izq: 1.7,
  ojo_der: 1.7,
  oreja_izq: 1.68,
  oreja_der: 1.68,
  hombro_izq: 1.44,
  hombro_der: 1.44,
  cadera_izq: 0.96,
  cadera_der: 0.96,
  rodilla_izq: 0.52,
  rodilla_der: 0.52,
  pie_izq: 0.08,
  pie_der: 0.08,
  torso: 1.28,
};

function CameraRig({
  preset,
  focusX,
  focusZ,
  attackDir,
}: {
  preset: CameraPreset;
  focusX: number;
  focusZ: number;
  attackDir: "right" | "left";
}) {
  const { camera } = useThree();
  const targetPos = useRef(new THREE.Vector3(focusX, 10, focusZ + 22));
  const lookTarget = useRef(new THREE.Vector3(focusX, 1.0, focusZ));
  const isTransitioning = useRef(true);

  useEffect(() => {
    isTransitioning.current = true;
    const sign = attackDir === "right" ? 1 : -1;
    if (preset === "saot_line") {
      // Iconic side-on SAOT angle looking straight down the offside plane
      targetPos.current.set(focusX - sign * 0.6, 3.2, focusZ + 14.5);
      lookTarget.current.set(focusX, 1.0, focusZ);
    } else if (preset === "tv") {
      targetPos.current.set(focusX - sign * 10, 11.5, focusZ + 20);
      lookTarget.current.set(focusX, 0.8, focusZ);
    } else if (preset === "top_down") {
      targetPos.current.set(focusX, 26, focusZ + 0.01);
      lookTarget.current.set(focusX, 0, focusZ);
    } else {
      isTransitioning.current = false;
    }
  }, [preset, focusX, focusZ, attackDir]);

  useFrame((_, delta) => {
    if (!isTransitioning.current || preset === "free") return;
    const alpha = Math.min(1, delta * 5.5);
    camera.position.lerp(targetPos.current, alpha);
    camera.lookAt(lookTarget.current);
    if (camera.position.distanceTo(targetPos.current) < 0.08) {
      isTransitioning.current = false;
    }
  });

  return (
    <OrbitControls
      makeDefault
      target={[focusX, 1.0, focusZ]}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={3}
      maxDistance={45}
      enableDamping
    />
  );
}

function Pitch3D({
  refWidth,
  refHeight,
  attackDir,
}: {
  refWidth: number;
  refHeight: number;
  attackDir: "right" | "left";
}) {
  const goalX = attackDir === "right" ? refWidth : 0;
  const inward = attackDir === "right" ? -1 : 1;
  const centerZ = refHeight / 2;

  const stripes = useMemo(() => {
    const count = 14;
    const stripeW = (refWidth + 24) / count;
    return Array.from({ length: count }, (_, i) => ({
      x: -12 + stripeW * (i + 0.5),
      width: stripeW,
      color: i % 2 === 0 ? "#134e31" : "#165b39",
    }));
  }, [refWidth]);

  return (
    <group>
      {/* Mowed grass stripes */}
      {stripes.map((s, idx) => (
        <mesh
          key={idx}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[s.x, -0.01, centerZ]}
          receiveShadow
        >
          <planeGeometry args={[s.width, refHeight + 24]} />
          <meshStandardMaterial color={s.color} roughness={0.92} />
        </mesh>
      ))}

      {/* Penalty Box Lines (16.5m x 40.32m) */}
      <group position={[0, 0.01, 0]}>
        {/* Goal line */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[goalX, 0, centerZ]}>
          <planeGeometry args={[0.14, refHeight + 16]} />
          <meshBasicMaterial color="#e2e8f0" />
        </mesh>
        {/* 18-yard box parallel line */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[goalX + inward * 16.5, 0, centerZ]}
        >
          <planeGeometry args={[0.12, 40.32]} />
          <meshBasicMaterial color="#e2e8f0" />
        </mesh>
        {/* 18-yard side lines */}
        {[-20.16, 20.16].map((offsetZ, i) => (
          <mesh
            key={`box-side-${i}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[goalX + inward * 8.25, 0, centerZ + offsetZ]}
          >
            <planeGeometry args={[16.5, 0.12]} />
            <meshBasicMaterial color="#e2e8f0" />
          </mesh>
        ))}

        {/* 6-yard box */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[goalX + inward * 5.5, 0, centerZ]}
        >
          <planeGeometry args={[0.1, 18.32]} />
          <meshBasicMaterial color="#cbd5e1" />
        </mesh>
        {[-9.16, 9.16].map((offsetZ, i) => (
          <mesh
            key={`six-side-${i}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[goalX + inward * 2.75, 0, centerZ + offsetZ]}
          >
            <planeGeometry args={[5.5, 0.1]} />
            <meshBasicMaterial color="#cbd5e1" />
          </mesh>
        ))}

        {/* Penalty spot (11m) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[goalX + inward * 11, 0.005, centerZ]}
        >
          <circleGeometry args={[0.18, 20]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      </group>

      {/* Regulation Goalposts (7.32m wide x 2.44m tall) */}
      <group position={[goalX, 0, centerZ]}>
        {/* Left & right posts */}
        {[-3.66, 3.66].map((zOff, idx) => (
          <mesh key={`post-${idx}`} position={[0, 1.22, zOff]}>
            <cylinderGeometry args={[0.07, 0.07, 2.44, 12]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.3} roughness={0.3} />
          </mesh>
        ))}
        {/* Crossbar */}
        <mesh position={[0, 2.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 7.32, 12]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.3} roughness={0.3} />
        </mesh>
        {/* Translucent net volume */}
        <mesh position={[-inward * 1.1, 1.22, 0]}>
          <boxGeometry args={[2.2, 2.44, 7.32]} />
          <meshStandardMaterial
            color="#94a3b8"
            transparent
            opacity={0.14}
            wireframe
          />
        </mesh>
      </group>
    </group>
  );
}

function PlayerMannequin3D({
  player,
  isReference,
  attackDir,
}: {
  player: DetectedPlayer;
  isReference: boolean;
  attackDir: "right" | "left";
}) {
  const roleColor = player.role === "defender" ? "#38bdf8" : "#ef4444";
  const bodyColor = player.jersey_color || roleColor;
  const leadH = PART_HEIGHT_M[player.leading_part_name] ?? 1.3;
  const facingYaw =
    attackDir === "right"
      ? player.role === "attacker"
        ? Math.PI / 2
        : -Math.PI / 2
      : player.role === "attacker"
      ? -Math.PI / 2
      : Math.PI / 2;

  return (
    <group position={[player.pitch_x_m, 0, player.pitch_y_m]}>
      {/* Ground ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[isReference ? 0.42 : 0.28, isReference ? 0.56 : 0.36, 28]} />
        <meshBasicMaterial color={roleColor} transparent opacity={isReference ? 0.95 : 0.55} />
      </mesh>

      {/* Articulated Mannequin */}
      <group rotation={[0, facingYaw, 0]}>
        {/* Legs */}
        <mesh position={[-0.12, 0.45, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.65, 6, 12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>
        <mesh position={[0.12, 0.45, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.65, 6, 12]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} />
        </mesh>

        {/* Torso (valid offside zone — jersey color) */}
        <mesh position={[0, 1.18, 0]} castShadow>
          <capsuleGeometry args={[0.19, 0.42, 8, 16]} />
          <meshStandardMaterial
            color={bodyColor}
            emissive={isReference ? roleColor : "#000000"}
            emissiveIntensity={isReference ? 0.18 : 0}
            roughness={0.45}
          />
        </mesh>

        {/* Arms (semi-transparent — excluded by IFAB Law 11.1) */}
        <mesh position={[-0.29, 1.15, 0]} rotation={[0, 0, 0.18]}>
          <capsuleGeometry args={[0.055, 0.45, 6, 10]} />
          <meshStandardMaterial color="#94a3b8" transparent opacity={0.35} />
        </mesh>
        <mesh position={[0.29, 1.15, 0]} rotation={[0, 0, -0.18]}>
          <capsuleGeometry args={[0.055, 0.45, 6, 10]} />
          <meshStandardMaterial color="#94a3b8" transparent opacity={0.35} />
        </mesh>

        {/* Head */}
        <mesh position={[0, 1.66, 0]} castShadow>
          <sphereGeometry args={[0.13, 16, 16]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
        </mesh>
      </group>

      {/* Leading valid body part marker + vertical drop line for reference players */}
      {isReference && (
        <>
          <mesh position={[0, leadH, 0]}>
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshBasicMaterial color={roleColor} />
          </mesh>
          <mesh position={[0, leadH / 2, 0]}>
            <cylinderGeometry args={[0.02, 0.02, leadH, 8]} />
            <meshBasicMaterial color={roleColor} transparent opacity={0.85} />
          </mesh>
          <Html position={[0, 2.08, 0]} center distanceFactor={14}>
            <div
              className={`whitespace-nowrap rounded border px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg ${
                player.role === "defender"
                  ? "border-sky-300 bg-sky-950/90 text-sky-200"
                  : "border-red-300 bg-red-950/90 text-red-200"
              }`}
            >
              #{player.player_id} {player.role === "defender" ? "DEF" : "ATK"} ·{" "}
              {player.leading_part_name}
            </div>
          </Html>
        </>
      )}
    </group>
  );
}

function GoalkeeperVisionCone({
  originX,
  originZ,
  goalX,
  centerZ,
}: {
  originX: number;
  originZ: number;
  goalX: number;
  centerZ: number;
}) {
  const dx = goalX - originX;
  const dz = centerZ - originZ;
  const dist = Math.max(2, Math.hypot(dx, dz));
  const midX = (originX + goalX) / 2;
  const midZ = (originZ + centerZ) / 2;
  const angleY = Math.atan2(dx, dz);

  return (
    <group position={[midX, 1.1, midZ]} rotation={[0, angleY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[3.66, dist, 24, 1, true]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function Var3DViewer({
  cvGeometry,
  leagueProfiles,
  initialLeagueProfile,
}: Var3DViewerProps) {
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("saot_line");
  const [activeLeague, setActiveLeague] =
    useState<LeagueProfileId>(initialLeagueProfile);
  const [showVisionCone, setShowVisionCone] = useState(false);

  const selectedProfile =
    leagueProfiles.find((p) => p.id === activeLeague) ?? leagueProfiles[0];
  const toleranceCm = selectedProfile?.tolerance_cm ?? 0;

  if (!cvGeometry || cvGeometry.players.length === 0) {
    return (
      <div className="flex aspect-video flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0b101b] p-8 text-center">
        <Box className="h-10 w-10 text-slate-600" />
        <h3 className="mt-3 text-sm font-bold text-slate-200">
          Sin datos geométricos CV para reconstrucción 3D
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-400">
          Cambia a la <strong>Vista TV</strong>, abre el{" "}
          <strong>Modo Operador VAR</strong> y pulsa{" "}
          <em>Recalcular en este frame</em> para detectar jugadores en tu GTX 1650 y generar la escena 3D SAOT.
        </p>
      </div>
    );
  }

  const { calibration_quad: quad, players, offside_lines: lines, attack_direction } =
    cvGeometry;
  const refDef = players.find((p) => p.player_id === lines.defender_player_id);
  const refAtt = players.find((p) => p.player_id === lines.attacker_player_id);

  const focusX = refDef
    ? refDef.pitch_x_m
    : quad.ref_width_m / 2;
  const focusZ = refDef
    ? refDef.pitch_y_m
    : quad.ref_height_m / 2;

  const marginCm = lines.margin_cm;
  let liveDecision: "OFFSIDE" | "ONSIDE" | "INCONCLUSIVE" = "INCONCLUSIVE";
  if (marginCm !== null) {
    if (marginCm > toleranceCm) liveDecision = "OFFSIDE";
    else liveDecision = "ONSIDE";
  }

  const attackSign = attack_direction === "right" ? 1 : -1;
  const goalX = attack_direction === "right" ? quad.ref_width_m : 0;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0b101b] shadow-2xl">
      {/* Top 3D SAOT HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-slate-950/90 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          <span className="font-mono text-xs font-bold tracking-widest text-slate-100 uppercase">
            SAOT 3D RECONSTRUCTION
          </span>
          <span
            className={`rounded px-2 py-0.5 font-mono text-[11px] font-black ${
              liveDecision === "OFFSIDE"
                ? "border border-red-500/40 bg-red-500/20 text-red-300"
                : liveDecision === "ONSIDE"
                ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                : "border border-amber-500/40 bg-amber-500/20 text-amber-300"
            }`}
          >
            {liveDecision}
            {marginCm !== null
              ? ` (${marginCm > 0 ? "+" : ""}${marginCm.toFixed(1)} cm)`
              : ""}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
          <span>Brazos excluidos (Regla 11.1 IFAB)</span>
        </div>
      </div>

      {/* Three.js WebGL Viewport */}
      <div className="relative h-[460px] w-full bg-[#060a10]">
        <Canvas shadows camera={{ position: [focusX, 6, focusZ + 16], fov: 42 }}>
          <color attach="background" args={["#060a10"]} />
          <fog attach="fog" args={["#060a10", 30, 75]} />
          <ambientLight intensity={0.65} />
          <directionalLight position={[12, 24, 14]} intensity={1.25} castShadow />
          <directionalLight position={[-12, 14, -10]} intensity={0.45} />

          <Pitch3D
            refWidth={quad.ref_width_m}
            refHeight={quad.ref_height_m}
            attackDir={attack_direction}
          />

          {/* Players */}
          {players.map((p) => (
            <PlayerMannequin3D
              key={p.player_id}
              player={p}
              isReference={
                p.player_id === lines.defender_player_id ||
                p.player_id === lines.attacker_player_id
              }
              attackDir={attack_direction}
            />
          ))}

          {/* SAOT Defender Vertical Wall (Blue) */}
          {refDef && (
            <group position={[refDef.pitch_x_m, 0, quad.ref_height_m / 2]}>
              <mesh position={[0, 1.15, 0]}>
                <boxGeometry args={[0.03, 2.3, quad.ref_height_m + 6]} />
                <meshBasicMaterial
                  color="#38bdf8"
                  transparent
                  opacity={0.28}
                  depthWrite={false}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[0.12, quad.ref_height_m + 6]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>

              {/* Active Premier League ~5 cm Tolerance Band */}
              {toleranceCm > 0 && (
                <mesh
                  rotation={[-Math.PI / 2, 0, 0]}
                  position={[
                    attackSign * (toleranceCm / 200),
                    0.035,
                    0,
                  ]}
                >
                  <planeGeometry args={[toleranceCm / 100, quad.ref_height_m + 6]} />
                  <meshBasicMaterial
                    color="#f59e0b"
                    transparent
                    opacity={0.55}
                  />
                </mesh>
              )}
            </group>
          )}

          {/* SAOT Attacker Vertical Wall (Red) */}
          {refAtt && (
            <group position={[refAtt.pitch_x_m, 0, quad.ref_height_m / 2]}>
              <mesh position={[0, 1.15, 0]}>
                <boxGeometry args={[0.025, 2.3, quad.ref_height_m + 6]} />
                <meshBasicMaterial
                  color="#ef4444"
                  transparent
                  opacity={0.22}
                  depthWrite={false}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 0]}>
                <planeGeometry args={[0.1, quad.ref_height_m + 6]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
            </group>
          )}

          {/* Goalkeeper Vision Cone (Positional Interference 3D) */}
          {showVisionCone && (
            <GoalkeeperVisionCone
              originX={
                refAtt
                  ? refAtt.pitch_x_m - attackSign * 6
                  : quad.ref_width_m / 2
              }
              originZ={refAtt ? refAtt.pitch_y_m : quad.ref_height_m / 2}
              goalX={goalX}
              centerZ={quad.ref_height_m / 2}
            />
          )}

          <CameraRig
            preset={cameraPreset}
            focusX={focusX}
            focusZ={focusZ}
            attackDir={attack_direction}
          />
        </Canvas>

        {/* Bottom-left Legend */}
        <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/80 px-3 py-1.5 font-mono text-[10px] text-slate-300 backdrop-blur">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Muro Defensor
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Muro Atacante
          </span>
          {toleranceCm > 0 && (
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" /> Tolerancia {toleranceCm} cm (Premier League)
            </span>
          )}
        </div>
      </div>

      {/* Interactive 3D Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0d1422] p-4">
        {/* Camera Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Camera className="h-3.5 w-3.5" />
            Cámara:
          </span>
          {(
            [
              ["saot_line", "Línea SAOT"],
              ["tv", "Vista TV"],
              ["top_down", "Cenital 2D"],
              ["free", "360° Libre"],
            ] as [CameraPreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCameraPreset(id)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                cameraPreset === id
                  ? "border-sky-400 bg-sky-500/20 text-sky-200"
                  : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Live Active League Protocol Switcher + Goalkeeper Vision Cone */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVisionCone((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              showVisionCone
                ? "border-amber-400 bg-amber-500/20 text-amber-200"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Cono Portero
          </button>

          <div className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-emerald-400" />
            <select
              value={activeLeague}
              onChange={(e) => setActiveLeague(e.target.value as LeagueProfileId)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              {leagueProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Live Protocol Note */}
      {marginCm !== null && marginCm > 0 && marginCm <= toleranceCm && (
        <div className="flex items-center gap-2 border-t border-amber-500/30 bg-amber-950/30 px-4 py-2 text-xs text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Con <strong>{selectedProfile?.name}</strong>, una ventaja de{" "}
            <strong>+{marginCm.toFixed(1)} cm</strong> cae dentro de la banda de tolerancia vigente ({toleranceCm} cm) →{" "}
            <strong>HABILITADO</strong>. En UEFA/FIFA/LaLiga (0 cm) sería <strong>FUERA DE JUEGO</strong>.
          </span>
        </div>
      )}
    </div>
  );
}
