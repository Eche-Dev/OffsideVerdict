from typing import Literal
from pydantic import BaseModel, Field


LeagueProfileId = Literal[
    "UEFA_FIFA_SAOT",
    "PREMIER_LEAGUE_SAOT",
    "LALIGA_SAOT",
    "IFAB_STANDARD",
]

AIProvider = Literal["gemini", "openrouter"]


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
    decision: Literal["OFFSIDE", "ONSIDE", "INCONCLUSIVE"]
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    margin_note: str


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
    match_context: MatchContext
    timeline: TimelineInfo
    verdict: VerdictInfo
    narrative_steps: list[NarrativeStep]
    rule_citations: list[RuleCitation]
    exceptions_checked: ExceptionsChecked
