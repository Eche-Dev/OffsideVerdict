from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BASE_DIR.parent.parent
RULES_PATH = REPO_ROOT / "data" / "rules" / "ifab_law11_offside.json"
LAW12_RULES_PATH = REPO_ROOT / "data" / "rules" / "ifab_law12_fouls_handball.json"
STORAGE_DIR = BASE_DIR / "storage"


class Settings(BaseSettings):
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openrouter_api_key: str = ""
    openrouter_model: str = "google/gemini-3.5-flash"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    max_extracted_frames: int = 120
    default_extract_fps: int = 15

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
