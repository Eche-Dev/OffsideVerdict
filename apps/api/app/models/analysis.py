from typing import Literal
from pydantic import BaseModel, Field


LeagueProfileId = Literal[
    "UEFA_FIFA_SAOT",
    "PREMIER_LEAGUE_SAOT",
    "LALIGA_SAOT",
    "IFAB_STANDARD",
]

AIProvider = Literal["gemini", "openrouter"]
AttackDirection = Literal["right", "left"]
AnalysisFocus = Literal["offside", "handball_foul", "full_var"]
VorMode = Literal["single", "multi_agent"]


class Point2D(BaseModel):
    x: float = Field(description="Coordenada X normalizada (0.0 a 1.0)")
    y: float = Field(description="Coordenada Y normalizada (0.0 a 1.0)")


class CalibrationQuad(BaseModel):
    top_left: Point2D
    top_right: Point2D
    bottom_right: Point2D
    bottom_left: Point2D
    ref_width_m: float = Field(default=16.5, gt=1.0, le=105.0)
    ref_height_m: float = Field(default=40.32, gt=1.0, le=68.0)


class DetectedKeypoint(BaseModel):
    name: str
    x: float
    y: float
    confidence: float
    valid_for_offside: bool


class DetectedPlayer(BaseModel):
    player_id: int
    team_cluster: Literal["team_a", "team_b"]
    role: Literal["attacker", "defender"]
    jersey_color: str
    bbox: list[float]  # [x1, y1, x2, y2] normalized 0..1
    valid_keypoints: list[DetectedKeypoint]
    leading_point: Point2D
    leading_part_name: str
    ground_point: Point2D
    pitch_x_m: float
    pitch_y_m: float


class OffsideLineSegment(BaseModel):
    start: Point2D
    end: Point2D


class DropLine(BaseModel):
    body_point: Point2D
    ground_point: Point2D
    part_name: str
    role: Literal["attacker", "defender"]


class OffsideLines(BaseModel):
    defender_player_id: int | None = None
    attacker_player_id: int | None = None
    defender_line: OffsideLineSegment | None = None
    attacker_line: OffsideLineSegment | None = None
    drop_lines: list[DropLine] = Field(default_factory=list)
    margin_cm: float | None = Field(
        default=None,
        description="Positivo = atacante adelantado (cm). Negativo = atacante habilitado (cm).",
    )
    tolerance_cm: float = 0.0
    geometric_decision: Literal["OFFSIDE", "ONSIDE", "INCONCLUSIVE"] = "INCONCLUSIVE"
    geometric_note: str = ""


class CVGeometryResult(BaseModel):
    frame_index: int
    image_width: int
    image_height: int
    device_used: str
    model_used: str
    attack_direction: AttackDirection
    defender_team_cluster: Literal["team_a", "team_b"]
    calibration_quad: CalibrationQuad
    players: list[DetectedPlayer]
    offside_lines: OffsideLines


class RecalibrateRequest(BaseModel):
    analysis_id: str
    frame_index: int = Field(ge=0)
    attack_direction: AttackDirection = "right"
    defender_team_cluster: Literal["team_a", "team_b"] = "team_b"
    league_profile: LeagueProfileId = "UEFA_FIFA_SAOT"
    calibration_quad: CalibrationQuad
    selected_defender_id: int | None = None
    selected_attacker_id: int | None = None


class MatchContext(BaseModel):
    detected_competition: str = Field(
        default="Competición no identificada",
        description="Liga o torneo detectado visualmente si aparece en marcador o gráficos.",
    )
    attacking_team: str = Field(
        default="Equipo atacante",
        description="Nombre o descripción de camiseta del equipo que ataca.",
    )
    defending_team: str = Field(
        default="Equipo defensor",
        description="Nombre o descripción de camiseta del equipo que defiende.",
    )
    camera_angle_quality: Literal["good", "moderate", "poor"] = Field(
        default="moderate",
        description="Calidad del ángulo de cámara para juzgar la línea de fuera de juego.",
    )


class TimelineInfo(BaseModel):
    fps: float
    total_frames: int
    pass_frame_index: int = Field(
        ge=0,
        description="Índice del frame exacto del primer contacto del pase (kick-point).",
    )
    frames_base_url: str
    frame_filenames: list[str]


class VerdictInfo(BaseModel):
    decision: Literal[
        "OFFSIDE",
        "ONSIDE",
        "FOUL_OR_HANDBALL",
        "NO_INFRACTION",
        "INCONCLUSIVE",
    ]
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    margin_note: str


class VorPanelResult(BaseModel):
    mode: VorMode = "single"
    primary_provider: str
    avar_provider: str | None = None
    consensus: Literal["UNANIMOUS", "SPLIT_REVIEW", "SINGLE_AGENT"] = "SINGLE_AGENT"
    avar_decision: str | None = None
    avar_audit_notes: str = ""
    exceptions_flagged: list[str] = Field(default_factory=list)


class AnalyzeUrlRequest(BaseModel):
    url: str = Field(min_length=8)
    start_sec: float = Field(default=0.0, ge=0.0)
    duration_sec: float = Field(default=8.0, ge=1.0, le=15.0)
    league_profile: LeagueProfileId = "UEFA_FIFA_SAOT"
    provider: AIProvider = "gemini"
    analysis_focus: AnalysisFocus = "offside"
    vor_mode: VorMode = "single"
    user_notes: str = ""


class NarrativeStep(BaseModel):
    step: int
    title: str
    frame_index: int = Field(ge=0)
    auto_pause: bool = False
    description: str


class RuleCitation(BaseModel):
    rule_id: str
    title: str
    excerpt: str
    applied_reason: str


class ExceptionsChecked(BaseModel):
    own_half: bool = False
    goal_kick_or_throw_in: bool = False
    deliberate_play_by_defender: bool = False
    goalkeeper_interference: bool = False


class AnalysisResponse(BaseModel):
    analysis_id: str
    provider_used: str
    media_type: Literal["video", "image"]
    league_profile: LeagueProfileId
    analysis_focus: AnalysisFocus = "offside"
    source_url: str | None = None
    match_context: MatchContext
    timeline: TimelineInfo
    verdict: VerdictInfo
    narrative_steps: list[NarrativeStep]
    rule_citations: list[RuleCitation]
    exceptions_checked: ExceptionsChecked
    cv_geometry: CVGeometryResult | None = None
    vor_panel: VorPanelResult | None = None
