import json
from functools import lru_cache
from typing import Any

from app.config import RULES_PATH


@lru_cache(maxsize=1)
def load_rules_data() -> dict[str, Any]:
    with RULES_PATH.open("r", encoding="utf-8") as f:
        return json.load(f)


def get_league_profile(profile_id: str) -> dict[str, Any]:
    data = load_rules_data()
    for profile in data.get("league_profiles", []):
        if profile["id"] == profile_id:
            return profile
    return data["league_profiles"][0]


def build_rules_prompt_context(profile_id: str) -> str:
    data = load_rules_data()
    profile = get_league_profile(profile_id)
    articles = data.get("articles", [])

    lines = [
        f"FUENTE OFICIAL: {data['metadata']['source']} ({data['metadata']['edition']})",
        f"PERFIL DE LIGA SELECCIONADO: {profile['name']} — {profile['description']}",
        "",
        "ARTÍCULOS VIGENTES DE LA REGLA 11 (IFAB):",
    ]
    for art in articles:
        lines.append(f"- [{art['rule_id']}] {art['title']}: {art['official_summary']}")
        if "valid_body_parts" in art:
            lines.append(f"  Partes válidas: {', '.join(art['valid_body_parts'])}")
            lines.append(f"  Partes excluidas: {', '.join(art['excluded_body_parts'])}")
        if "exceptions" in art:
            lines.append(f"  Excepciones: {'; '.join(art['exceptions'])}")
    return "\n".join(lines)
