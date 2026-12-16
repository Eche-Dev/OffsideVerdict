from pathlib import Path
from typing import Any, Literal

import cv2
import numpy as np

from app.config import STORAGE_DIR
from app.models.analysis import (
    AttackDirection,
    CalibrationQuad,
    CVGeometryResult,
    DetectedKeypoint,
    DetectedPlayer,
    DropLine,
    LeagueProfileId,
    OffsideLines,
    OffsideLineSegment,
    Point2D,
)
from app.services.rules import get_league_profile

# COCO 17-keypoint mapping with strict IFAB Law 11.1 validity (no elbows/wrists/hands)
COCO_KEYPOINTS: list[tuple[int, str, bool]] = [
    (0, "cabeza", True),
    (1, "ojo_izq", True),
    (2, "ojo_der", True),
    (3, "oreja_izq", True),
    (4, "oreja_der", True),
    (5, "hombro_izq", True),
    (6, "hombro_der", True),
    (7, "codo_izq", False),      # Excluido por Regla 11.1 IFAB
    (8, "codo_der", False),      # Excluido por Regla 11.1 IFAB
    (9, "mano_izq", False),      # Excluido por Regla 11.1 IFAB
    (10, "mano_der", False),     # Excluido por Regla 11.1 IFAB
    (11, "cadera_izq", True),
    (12, "cadera_der", True),
    (13, "rodilla_izq", True),
    (14, "rodilla_der", True),
    (15, "pie_izq", True),
    (16, "pie_der", True),
]

MODEL_NAME = "yolo11n-pose.pt"
_pose_model: Any = None
_device_label: str = "cpu"
_use_cuda: bool = False


def get_cv_status() -> dict[str, Any]:
    try:
        import torch  # type: ignore
        import ultralytics  # type: ignore

        cuda_ok = torch.cuda.is_available()
        gpu_name = torch.cuda.get_device_name(0) if cuda_ok else None
        return {
            "cv_available": True,
            "cuda_available": cuda_ok,
            "gpu_name": gpu_name,
            "pose_model": MODEL_NAME,
            "ultralytics_version": getattr(ultralytics, "__version__", "unknown"),
        }
    except Exception as exc:
        return {
            "cv_available": False,
            "cuda_available": False,
            "gpu_name": None,
            "pose_model": MODEL_NAME,
            "error": str(exc),
        }


def _get_pose_model():
    global _pose_model, _device_label, _use_cuda
    if _pose_model is not None:
        return _pose_model

    try:
        import truststore  # type: ignore

        truststore.inject_into_ssl()
    except Exception:
        pass

    import torch  # type: ignore
    from ultralytics import YOLO  # type: ignore

    _use_cuda = torch.cuda.is_available()
    _device_label = f"cuda:0 ({torch.cuda.get_device_name(0)})" if _use_cuda else "cpu"
    _pose_model = YOLO(MODEL_NAME)
    return _pose_model


def default_calibration_quad() -> CalibrationQuad:
    """Default trapezoid matching typical elevated broadcast football camera perspective."""
    return CalibrationQuad(
        top_left=Point2D(x=0.22, y=0.26),
        top_right=Point2D(x=0.78, y=0.26),
        bottom_right=Point2D(x=0.92, y=0.86),
        bottom_left=Point2D(x=0.08, y=0.86),
        ref_width_m=16.5,
        ref_height_m=40.32,
    )


def _extract_jersey_rgb(image_bgr: np.ndarray, bbox_px: tuple[int, int, int, int]) -> tuple[np.ndarray, str]:
    h_img, w_img = image_bgr.shape[:2]
    x1, y1, x2, y2 = bbox_px
    bw = max(1, x2 - x1)
    bh = max(1, y2 - y1)

    # Torso region: 18%..55% vertically, 25%..75% horizontally
    tx1 = max(0, min(w_img - 1, int(x1 + bw * 0.25)))
    tx2 = max(tx1 + 1, min(w_img, int(x1 + bw * 0.75)))
    ty1 = max(0, min(h_img - 1, int(y1 + bh * 0.18)))
    ty2 = max(ty1 + 1, min(h_img, int(y1 + bh * 0.55)))

    crop = image_bgr[ty1:ty2, tx1:tx2]
    if crop.size == 0:
        return np.array([148.0, 163.0, 184.0]), "#94a3b8"

    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    # Exclude green turf pixels (Hue 32..88, Sat > 45, Val > 40)
    green_mask = (hsv[:, :, 0] >= 32) & (hsv[:, :, 0] <= 88) & (hsv[:, :, 1] >= 45) & (hsv[:, :, 2] >= 40)
    valid_bgr = crop[~green_mask]
    if valid_bgr.shape[0] < 10:
        valid_bgr = crop.reshape(-1, 3)

    median_bgr = np.median(valid_bgr, axis=0)
    rgb = np.array([median_bgr[2], median_bgr[1], median_bgr[0]], dtype=np.float32)
    hex_color = "#{:02x}{:02x}{:02x}".format(
        int(np.clip(rgb[0], 0, 255)),
        int(np.clip(rgb[1], 0, 255)),
        int(np.clip(rgb[2], 0, 255)),
    )
    return rgb, hex_color


def _kmeans_two_teams(colors: list[np.ndarray]) -> list[Literal["team_a", "team_b"]]:
    n = len(colors)
    if n == 0:
        return []
    if n == 1:
        return ["team_a"]

    arr = np.stack(colors, axis=0).astype(np.float32)
    # Pick the two farthest colors as initial centroids for deterministic team separation
    dists = np.linalg.norm(arr[:, None, :] - arr[None, :, :], axis=2)
    i, j = np.unravel_index(int(np.argmax(dists)), dists.shape)
    c0 = arr[i].copy()
    c1 = arr[j].copy()

    labels = np.zeros(n, dtype=np.int32)
    for _ in range(12):
        d0 = np.linalg.norm(arr - c0, axis=1)
        d1 = np.linalg.norm(arr - c1, axis=1)
        new_labels = (d1 < d0).astype(np.int32)
        if np.array_equal(new_labels, labels):
            break
        labels = new_labels
        if np.any(labels == 0):
            c0 = arr[labels == 0].mean(axis=0)
        if np.any(labels == 1):
            c1 = arr[labels == 1].mean(axis=0)

    return ["team_a" if int(lbl) == 0 else "team_b" for lbl in labels]


def _compute_homographies(quad: CalibrationQuad) -> tuple[np.ndarray, np.ndarray]:
    src = np.array(
        [
            [quad.top_left.x, quad.top_left.y],
            [quad.top_right.x, quad.top_right.y],
            [quad.bottom_right.x, quad.bottom_right.y],
            [quad.bottom_left.x, quad.bottom_left.y],
        ],
        dtype=np.float32,
    )
    dst = np.array(
        [
            [0.0, 0.0],
            [quad.ref_width_m, 0.0],
            [quad.ref_width_m, quad.ref_height_m],
            [0.0, quad.ref_height_m],
        ],
        dtype=np.float32,
    )
    H = cv2.getPerspectiveTransform(src, dst)
    H_inv = np.linalg.inv(H)
    return H, H_inv


def _project_point(M: np.ndarray, x: float, y: float) -> tuple[float, float]:
    vec = np.array([x, y, 1.0], dtype=np.float64)
    res = M @ vec
    w = res[2] if abs(res[2]) > 1e-9 else 1e-9
    return float(res[0] / w), float(res[1] / w)


def _build_perspective_offside_line(
    H_inv: np.ndarray,
    pitch_x_m: float,
    ref_height_m: float,
) -> OffsideLineSegment:
    # Span slightly beyond the calibrated rectangle vertically so the line crosses the visible pitch
    y_top = -ref_height_m * 0.25
    y_bot = ref_height_m * 1.25
    x1, y1 = _project_point(H_inv, pitch_x_m, y_top)
    x2, y2 = _project_point(H_inv, pitch_x_m, y_bot)
    return OffsideLineSegment(
        start=Point2D(x=round(x1, 5), y=round(y1, 5)),
        end=Point2D(x=round(x2, 5), y=round(y2, 5)),
    )


def analyze_frame_geometry(
    frame_path: Path,
    frame_index: int,
    league_profile: LeagueProfileId = "UEFA_FIFA_SAOT",
    attack_direction: AttackDirection = "right",
    defender_team_cluster: Literal["team_a", "team_b"] = "team_b",
    calibration_quad: CalibrationQuad | None = None,
    selected_defender_id: int | None = None,
    selected_attacker_id: int | None = None,
) -> CVGeometryResult:
    image_bgr = cv2.imread(str(frame_path))
    if image_bgr is None:
        raise FileNotFoundError(f"No se pudo leer el frame: {frame_path}")

    img_h, img_w = image_bgr.shape[:2]
    quad = calibration_quad or default_calibration_quad()
    H, H_inv = _compute_homographies(quad)

    model = _get_pose_model()
    predict_kwargs: dict[str, Any] = {
        "source": image_bgr,
        "conf": 0.28,
        "verbose": False,
        "device": 0 if _use_cuda else "cpu",
    }
    if _use_cuda:
        predict_kwargs["half"] = True

    results = model.predict(**predict_kwargs)
    if _use_cuda:
        try:
            import torch  # type: ignore

            torch.cuda.empty_cache()
        except Exception:
            pass

    raw_detections: list[dict[str, Any]] = []
    jersey_colors_rgb: list[np.ndarray] = []

    if results and len(results) > 0:
        res = results[0]
        boxes = res.boxes
        kpts_obj = res.keypoints

        if boxes is not None and len(boxes) > 0:
            xyxy_arr = boxes.xyxy.cpu().numpy()
            kpts_xy = kpts_obj.xy.cpu().numpy() if kpts_obj is not None else None
            kpts_conf = (
                kpts_obj.conf.cpu().numpy()
                if (kpts_obj is not None and kpts_obj.conf is not None)
                else None
            )

            for idx, box in enumerate(xyxy_arr):
                x1, y1, x2, y2 = [float(v) for v in box]
                bh = y2 - y1
                # Filter tiny background spectators/noise
                if bh < img_h * 0.04:
                    continue

                rgb_vec, hex_color = _extract_jersey_rgb(
                    image_bgr, (int(x1), int(y1), int(x2), int(y2))
                )
                jersey_colors_rgb.append(rgb_vec)

                # Extract keypoints strictly filtered by IFAB Law 11.1
                kpt_list: list[DetectedKeypoint] = []
                if kpts_xy is not None and idx < len(kpts_xy):
                    for k_idx, k_name, is_valid in COCO_KEYPOINTS:
                        kx, ky = float(kpts_xy[idx][k_idx][0]), float(kpts_xy[idx][k_idx][1])
                        kc = float(kpts_conf[idx][k_idx]) if kpts_conf is not None else 0.5
                        if kx <= 1.0 and ky <= 1.0:
                            continue
                        if kc < 0.25:
                            continue
                        kpt_list.append(
                            DetectedKeypoint(
                                name=k_name,
                                x=round(kx / img_w, 5),
                                y=round(ky / img_h, 5),
                                confidence=round(kc, 3),
                                valid_for_offside=is_valid,
                            )
                        )

                # Foot / ground contact point (average of ankles if visible, else bottom-center of bbox)
                feet = [k for k in kpt_list if k.name in ("pie_izq", "pie_der")]
                if feet:
                    ground_y = max(f.y for f in feet)
                    ground_x = sum(f.x for f in feet) / len(feet)
                else:
                    ground_x = ((x1 + x2) / 2.0) / img_w
                    ground_y = y2 / img_h

                valid_kpts = [k for k in kpt_list if k.valid_for_offside]

                # Leading valid body part in the attacking direction
                if valid_kpts:
                    if attack_direction == "right":
                        leading_kpt = max(valid_kpts, key=lambda k: k.x)
                    else:
                        leading_kpt = min(valid_kpts, key=lambda k: k.x)
                    leading_pt = Point2D(x=leading_kpt.x, y=leading_kpt.y)
                    leading_part = leading_kpt.name
                else:
                    lx = (x2 / img_w) if attack_direction == "right" else (x1 / img_w)
                    leading_pt = Point2D(x=round(lx, 5), y=round((y1 + bh * 0.25) / img_h, 5))
                    leading_part = "torso"

                # Vertical drop from leading body part to the player's ground plane Y
                drop_ground = Point2D(x=leading_pt.x, y=round(ground_y, 5))
                pitch_x, pitch_y = _project_point(H, drop_ground.x, drop_ground.y)

                raw_detections.append(
                    {
                        "player_id": len(raw_detections) + 1,
                        "jersey_color": hex_color,
                        "bbox": [
                            round(x1 / img_w, 5),
                            round(y1 / img_h, 5),
                            round(x2 / img_w, 5),
                            round(y2 / img_h, 5),
                        ],
                        "valid_keypoints": valid_kpts,
                        "leading_point": leading_pt,
                        "leading_part_name": leading_part,
                        "ground_point": drop_ground,
                        "pitch_x_m": round(pitch_x, 3),
                        "pitch_y_m": round(pitch_y, 3),
                    }
                )

    team_clusters = _kmeans_two_teams(jersey_colors_rgb)
    players: list[DetectedPlayer] = []
    for det, cluster in zip(raw_detections, team_clusters):
        role: Literal["attacker", "defender"] = (
            "defender" if cluster == defender_team_cluster else "attacker"
        )
        players.append(
            DetectedPlayer(
                player_id=det["player_id"],
                team_cluster=cluster,
                role=role,
                jersey_color=det["jersey_color"],
                bbox=det["bbox"],
                valid_keypoints=det["valid_keypoints"],
                leading_point=det["leading_point"],
                leading_part_name=det["leading_part_name"],
                ground_point=det["ground_point"],
                pitch_x_m=det["pitch_x_m"],
                pitch_y_m=det["pitch_y_m"],
            )
        )

    defenders = [p for p in players if p.role == "defender"]
    attackers = [p for p in players if p.role == "attacker"]

    # Pick defender (user-selected or deepest outfield defender in attack direction)
    chosen_def: DetectedPlayer | None = None
    if selected_defender_id is not None:
        chosen_def = next((p for p in players if p.player_id == selected_defender_id), None)
    if chosen_def is None and defenders:
        if attack_direction == "right":
            chosen_def = max(defenders, key=lambda p: p.pitch_x_m)
        else:
            chosen_def = min(defenders, key=lambda p: p.pitch_x_m)

    # Pick attacker (user-selected or furthest forward attacker)
    chosen_att: DetectedPlayer | None = None
    if selected_attacker_id is not None:
        chosen_att = next((p for p in players if p.player_id == selected_attacker_id), None)
    if chosen_att is None and attackers:
        if attack_direction == "right":
            chosen_att = max(attackers, key=lambda p: p.pitch_x_m)
        else:
            chosen_att = min(attackers, key=lambda p: p.pitch_x_m)

    profile = get_league_profile(league_profile)
    tolerance_cm = float(profile.get("tolerance_cm", 0.0))

    offside_lines = OffsideLines(tolerance_cm=tolerance_cm)
    if chosen_def is not None:
        offside_lines.defender_player_id = chosen_def.player_id
        offside_lines.defender_line = _build_perspective_offside_line(
            H_inv, chosen_def.pitch_x_m, quad.ref_height_m
        )
        offside_lines.drop_lines.append(
            DropLine(
                body_point=chosen_def.leading_point,
                ground_point=chosen_def.ground_point,
                part_name=chosen_def.leading_part_name,
                role="defender",
            )
        )

    if chosen_att is not None:
        offside_lines.attacker_player_id = chosen_att.player_id
        offside_lines.attacker_line = _build_perspective_offside_line(
            H_inv, chosen_att.pitch_x_m, quad.ref_height_m
        )
        offside_lines.drop_lines.append(
            DropLine(
                body_point=chosen_att.leading_point,
                ground_point=chosen_att.ground_point,
                part_name=chosen_att.leading_part_name,
                role="attacker",
            )
        )

    if chosen_def is not None and chosen_att is not None:
        # Positive margin_cm => attacker is ahead of defender toward opponents' goal line
        delta_m = (
            (chosen_att.pitch_x_m - chosen_def.pitch_x_m)
            if attack_direction == "right"
            else (chosen_def.pitch_x_m - chosen_att.pitch_x_m)
        )
        margin_cm = round(delta_m * 100.0, 1)
        offside_lines.margin_cm = margin_cm

        if margin_cm > tolerance_cm:
            offside_lines.geometric_decision = "OFFSIDE"
            offside_lines.geometric_note = (
                f"Atacante #{chosen_att.player_id} ({chosen_att.leading_part_name}) "
                f"adelantado +{margin_cm:.1f} cm respecto al defensor #{chosen_def.player_id} "
                f"({chosen_def.leading_part_name}). Protocolo {profile['name']} (tolerancia {tolerance_cm:.0f} cm)."
            )
        elif margin_cm > 0 and tolerance_cm > 0:
            offside_lines.geometric_decision = "ONSIDE"
            offside_lines.geometric_note = (
                f"Diferencia de +{margin_cm:.1f} cm dentro de la banda de tolerancia vigente "
                f"({tolerance_cm:.0f} cm) de {profile['name']} → HABILITADO."
            )
        else:
            offside_lines.geometric_decision = "ONSIDE"
            offside_lines.geometric_note = (
                f"Atacante #{chosen_att.player_id} habilitado por {abs(margin_cm):.1f} cm "
                f"detrás de la línea defensiva (#{chosen_def.player_id})."
            )
    else:
        offside_lines.geometric_decision = "INCONCLUSIVE"
        offside_lines.geometric_note = (
            "No se detectaron suficientes jugadores de ambos equipos. "
            "Activa el Modo Operador VAR para ajustar los puntos o cambiar el frame."
        )

    return CVGeometryResult(
        frame_index=frame_index,
        image_width=img_w,
        image_height=img_h,
        device_used=_device_label,
        model_used=MODEL_NAME,
        attack_direction=attack_direction,
        defender_team_cluster=defender_team_cluster,
        calibration_quad=quad,
        players=players,
        offside_lines=offside_lines,
    )


def get_analysis_frame_path(analysis_id: str, frame_index: int) -> Path:
    frames_dir = STORAGE_DIR / analysis_id / "frames"
    if not frames_dir.exists():
        raise FileNotFoundError(f"No se encontró la sesión de análisis {analysis_id}.")
    frames = sorted(frames_dir.glob("frame_*.jpg"))
    if not frames:
        raise FileNotFoundError("No hay frames disponibles para este análisis.")
    clamped = max(0, min(frame_index, len(frames) - 1))
    return frames[clamped]
