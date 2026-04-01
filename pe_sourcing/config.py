import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    CH_API_KEY: str
    DATABASE_URL: str
    LLM_MODEL_PATH: str = "models/mistral-7b-instruct-v0.2.Q4_K_M.gguf"
    FILING_DOWNLOAD_DIR: str = "filings"
    FAISS_INDEX_DIR: str = "faiss_index"
    LLM_CONTEXT_LENGTH: int = 4096

    # Ingestion constants
    FILING_LOOKBACK_YEARS: int = 5
    MAX_CONCURRENT_DOWNLOADS: int = 10
    INGESTION_SKIP_WITHIN_DAYS: int = 7

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


CFG = Settings()
