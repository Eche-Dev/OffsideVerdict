export type LeagueProfileId =
  | "UEFA_FIFA_SAOT"
  | "PREMIER_LEAGUE_SAOT"
  | "LALIGA_SAOT"
  | "IFAB_STANDARD";

export type AIProvider = "gemini" | "openrouter";
export type AttackDirection = "right" | "left";
export type AnalysisFocus = "offside" | "handball_foul" | "full_var";
export type VorMode = "single" | "multi_agent";

export interface Point2D {
  x: number;
  y: number;
}

export interface CalibrationQuad {
  top_left: Point2D;
  top_right: Point2D;
  bottom_right: Point2D;
  bottom_left: Point2D;
  ref_width_m: number;
  ref_height_m: number;
}

export interface DetectedKeypoint {
  name: string;
  x: number;
  y: number;
  confidence: number;
  valid_for_offside: boolean;
}

export interface DetectedPlayer {
  player_id: number;
  team_cluster: "team_a" | "team_b";
  role: "attacker" | "defender";
  jersey_color: string;
  bbox: number[];
  valid_keypoints: DetectedKeypoint[];
  leading_point: Point2D;
  leading_part_name: string;
  ground_point: Point2D;
  pitch_x_m: number;
  pitch_y_m: number;
}

export interface OffsideLineSegment {
  start: Point2D;
  end: Point2D;
}

export interface DropLine {
  body_point: Point2D;
  ground_point: Point2D;
  part_name: string;
  role: "attacker" | "defender";
}

export interface OffsideLines {
  defender_player_id: number | null;
  attacker_player_id: number | null;
  defender_line: OffsideLineSegment | null;
  attacker_line: OffsideLineSegment | null;
  drop_lines: DropLine[];
  margin_cm: number | null;
  tolerance_cm: number;
  geometric_decision: "OFFSIDE" | "ONSIDE" | "INCONCLUSIVE";
  geometric_note: string;
}

export interface CVGeometryResult {
  frame_index: number;
  image_width: number;
  image_height: number;
  device_used: string;
  model_used: string;
  attack_direction: AttackDirection;
  defender_team_cluster: "team_a" | "team_b";
  calibration_quad: CalibrationQuad;
  players: DetectedPlayer[];
  offside_lines: OffsideLines;
}

export interface RecalibrateRequest {
  analysis_id: string;
  frame_index: number;
  attack_direction: AttackDirection;
  defender_team_cluster: "team_a" | "team_b";
  league_profile: LeagueProfileId;
  calibration_quad: CalibrationQuad;
  selected_defender_id?: number | null;
  selected_attacker_id?: number | null;
}

export interface LeagueProfile {
  id: LeagueProfileId;
  name: string;
  technology: string;
  tolerance_cm: number;
  description: string;
}

export interface RuleArticle {
  rule_id: string;
  title: string;
  official_summary: string;
  valid_body_parts?: string[];
  excluded_body_parts?: string[];
  level_rule?: string;
  evaluation_moment?: string;
  active_involvement_criteria?: string[];
  deliberate_play_indicators?: string[];
  exceptions?: string[];
}

export interface RulesPayload {
  metadata: {
    source: string;
    edition: string;
    law_number: number;
    law_title: string;
    strict_policy: string;
  };
  league_profiles: LeagueProfile[];
  articles: RuleArticle[];
}

export interface MatchContext {
  detected_competition: string;
  attacking_team: string;
  defending_team: string;
  camera_angle_quality: "good" | "moderate" | "poor";
}

export interface TimelineInfo {
  fps: number;
  total_frames: number;
  pass_frame_index: number;
  frames_base_url: string;
  frame_filenames: string[];
}

export interface VerdictInfo {
  decision:
    | "OFFSIDE"
    | "ONSIDE"
    | "FOUL_OR_HANDBALL"
    | "NO_INFRACTION"
    | "INCONCLUSIVE";
  confidence: number;
  summary: string;
  margin_note: string;
}

export interface VorPanelResult {
  mode: VorMode;
  primary_provider: string;
  avar_provider?: string | null;
  consensus: "UNANIMOUS" | "SPLIT_REVIEW" | "SINGLE_AGENT";
  avar_decision?: string | null;
  avar_audit_notes: string;
  exceptions_flagged: string[];
}

export interface AnalyzeUrlRequest {
  url: string;
  start_sec: number;
  duration_sec: number;
  league_profile: LeagueProfileId;
  provider: AIProvider;
  analysis_focus: AnalysisFocus;
  vor_mode: VorMode;
  user_notes: string;
}

export interface NarrativeStep {
  step: number;
  title: string;
  frame_index: number;
  auto_pause: boolean;
  description: string;
}

export interface RuleCitation {
  rule_id: string;
  title: string;
  excerpt: string;
  applied_reason: string;
}

export interface ExceptionsChecked {
  own_half: boolean;
  goal_kick_or_throw_in: boolean;
  deliberate_play_by_defender: boolean;
  goalkeeper_interference: boolean;
}

export interface AnalysisResponse {
  analysis_id: string;
  provider_used: string;
  media_type: "video" | "image";
  league_profile: LeagueProfileId;
  analysis_focus?: AnalysisFocus;
  source_url?: string | null;
  match_context: MatchContext;
  timeline: TimelineInfo;
  verdict: VerdictInfo;
  narrative_steps: NarrativeStep[];
  rule_citations: RuleCitation[];
  exceptions_checked: ExceptionsChecked;
  cv_geometry?: CVGeometryResult | null;
  vor_panel?: VorPanelResult | null;
}

export interface HealthResponse {
  status: string;
  ffmpeg_available: boolean;
  ytdlp_available?: boolean;
  cv?: {
    cv_available: boolean;
    cuda_available: boolean;
    gpu_name: string | null;
    pose_model: string;
  };
  providers: {
    gemini_configured: boolean;
    gemini_model: string;
    openrouter_configured: boolean;
    openrouter_model: string;
  };
}
