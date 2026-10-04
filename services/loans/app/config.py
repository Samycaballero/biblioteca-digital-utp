from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgre123@postgres:5432/biblioteca_db"
    MINIO_ENDPOINT: str = "minio:9000"
    MINIO_EXTERNAL_ENDPOINT: str = "http://localhost:9000"
    MINIO_ROOT_USER: str = "minioadmin"
    MINIO_ROOT_PASSWORD: str = "minioadmin"
    MINIO_BUCKET_NAME: str = "biblioteca-documentos-privados"
    CATALOG_SERVICE_URL: str = "http://catalog_service:8002"
    API_GATEWAY_URL: str = "http://localhost:8000/api/v1"
    JWT_SECRET_KEY: str = "thesis_jwt_secret_dev_key_super_secure_2026"
    LOAN_DEFAULT_DAYS: int = 7
    EPHEMERAL_TICKET_EXPIRATION_SECONDS: int = 60
    SERVICE_PORT: int = 8003
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:8000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
    ]

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
