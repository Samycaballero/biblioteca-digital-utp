from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    AUTH_SERVICE_URL: str = "http://auth_service:8001"
    CATALOG_SERVICE_URL: str = "http://catalog_service:8002"
    LOANS_SERVICE_URL: str = "http://loans_service:8003"
    JWT_SECRET_KEY: str = "thesis_jwt_secret_dev_key_super_secure_2026"
    JWT_ALGORITHM: str = "HS256"
    SERVICE_PORT: int = 8000
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:8000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
    ]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
