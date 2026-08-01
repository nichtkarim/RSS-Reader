from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite+aiosqlite:///./rssreader.db"
    secret_key: str = "dev-secret-change-me"
    access_token_expire_minutes: int = 30
    cors_origins: str = "http://localhost:3000"
    allow_private_networks: bool = False
    youtube_api_key: str = ""
    instagram_enabled: bool = False
    max_feed_bytes: int = 10 * 1024 * 1024
    fetch_timeout: float = 15.0
    user_agent: str = "RSSReader/0.1 (+https://localhost)"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
