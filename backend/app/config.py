from pydantic import BaseModel
import os


class Settings(BaseModel):
    app_name: str = "肤况外观观察"
    version: str = "0.1.0-mock"
    observe_mode: str = os.environ.get("SKIN_OBSERVE_MODE", "mock")
    max_upload_bytes: int = 4 * 1024 * 1024
    facepp_api_key: str | None = os.environ.get("FACEPP_API_KEY")
    facepp_api_secret: str | None = os.environ.get("FACEPP_API_SECRET")


settings = Settings()
