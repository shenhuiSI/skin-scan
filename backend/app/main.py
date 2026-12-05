import json
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from io import BytesIO

from PIL import Image

from .config import settings
from .observe import ObserveError, build_report
from .privacy import PRIVACY

DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"

app = FastAPI(title=settings.app_name, version=settings.version)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "version": settings.version,
        "mode": settings.observe_mode,
    }


@app.get("/api/privacy")
def privacy() -> dict[str, Any]:
    return PRIVACY


@app.get("/api/demo-report")
def demo_report() -> dict[str, Any]:
    if settings.observe_mode != "mock":
        raise HTTPException(404, "仅 mock 模式提供样稿报告")
    buf = BytesIO()
    Image.new("RGB", (640, 480), (188, 148, 138)).save(buf, format="JPEG")
    return build_report(
        buf.getvalue(),
        {
            "quality_ok": True,
            "face_width_px": 320,
            "track_width": 640,
            "track_height": 480,
            "quality_notes": ["样稿入口：未使用真实摄像头"],
        },
    )


@app.post("/api/observe")
async def observe(
    photo: UploadFile = File(...),
    capture: str = Form("{}"),
) -> dict[str, Any]:
    try:
        meta = json.loads(capture)
        if not isinstance(meta, dict):
            raise ValueError("capture 必须是对象")
    except ValueError as exc:
        raise HTTPException(400, "拍摄参数无法解析") from exc

    data = await photo.read()
    try:
        report = build_report(data, meta)
    except ObserveError as exc:
        raise HTTPException(422, str(exc)) from exc
    finally:
        data = b""
        await photo.close()
    return report


if DIST.is_dir():
    app.mount("/", StaticFiles(directory=str(DIST), html=True), name="ui")
