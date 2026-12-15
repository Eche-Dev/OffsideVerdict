export type LeagueProfileId =
  | "UEFA_FIFA_SAOT"
  | "PREMIER_LEAGUE_SAOT"
  | "LALIGA_SAOT"
  | "IFAB_STANDARD";

export type AIProvider = "gemini" | "openrouter";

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
  decision: "OFFSIDE" | "ONSIDE" | "INCONCLUSIVE";
  confidence: number;
  summary: string;
  margin_note: string;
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
  match_context: MatchContext;
  timeline: TimelineInfo;
  verdict: VerdictInfo;
  narrative_steps: NarrativeStep[];
  rule_citations: RuleCitation[];
  exceptions_checked: ExceptionsChecked;
}

export interface HealthResponse {
  status: string;
  ffmpeg_available: boolean;
  providers: {
    gemini_configured: boolean;
    gemini_model: string;
    openrouter_configured: boolean;
    openrouter_model: string;
  };
}
