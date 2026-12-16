import json
from functools import lru_cache
from typing import Any

from app.config import LAW12_RULES_PATH, RULES_PATH


@lru_cache(maxsize=1)
def load_rules_data() -> dict[str, Any]:
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


@lru_cache(maxsize=1)
def load_law12_data() -> dict[str, Any]:
    with LAW12_RULES_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def load_all_rules() -> dict[str, Any]:
    law11 = load_rules_data()
    law12 = load_law12_data()
    return {
        **law11,
        "law12_metadata": law12["metadata"],
        "law12_articles": law12["articles"],
    }


def get_league_profile(profile_id: str) -> dict[str, Any]:
    data = load_rules_data()
    for profile in data.get("league_profiles", []):
        if profile["id"] == profile_id:
            return profile
    return data["league_profiles"][0]


def build_rules_prompt_context(profile_id: str, analysis_focus: str = "offside") -> str:
    data = load_rules_data()
    profile = get_league_profile(profile_id)
    lines = [
        f"FUENTE OFICIAL: {data['metadata']['source']} ({data['metadata']['edition']})",
        f"PERFIL DE LIGA SELECCIONADO: {profile['name']} — {profile['description']}",
        "",
    ]

    if analysis_focus in ("offside", "full_var"):
        lines.append("ARTÍCULOS VIGENTES DE LA REGLA 11 — FUERA DE JUEGO (IFAB):")
        for art in data.get("articles", []):
            lines.append(f"- [{art['rule_id']}] {art['title']}: {art['official_summary']}")
            if "valid_body_parts" in art:
                lines.append(f"  Partes válidas: {', '.join(art['valid_body_parts'])}")
                lines.append(f"  Partes excluidas: {', '.join(art['excluded_body_parts'])}")
            if "exceptions" in art:
                lines.append(f"  Excepciones: {'; '.join(art['exceptions'])}")
        lines.append("")

    if analysis_focus in ("handball_foul", "full_var"):
        law12 = load_law12_data()
        lines.append("ARTÍCULOS VIGENTES DE LA REGLA 12 — MANOS, FALTAS Y PROTOCOLO VAR (IFAB):")
        for art in law12.get("articles", []):
            lines.append(f"- [{art['rule_id']}] {art['title']}: {art['official_summary']}")
            for key in (
                "punishable_criteria",
                "non_punishable_notes",
                "disciplinary_levels",
                "penalty_area_distinction",
                "reviewable_categories",
            ):
                if key in art:
                    lines.append(f"  {key}: {'; '.join(art[key])}")
        lines.append("")

    return "\n".join(lines)
