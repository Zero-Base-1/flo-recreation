from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite+aiosqlite:///./flo_dev.db"
    llm_provider: str = "offline"  # gemini | ollama | offline
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    llm_base_url: str = "http://localhost:11434/v1"
    llm_model: str = "llama3.2"
    llm_api_key: str = "ollama"


settings = Settings()
