from io import BytesIO
from typing import Any

from PIL import Image, UnidentifiedImageError

from .config import settings
from .privacy import PRIVACY
from .providers import get_provider
from .templates import ADULT_ONLY, CLINIC_NOTE, DISCLAIMER, EDUCATION


class ObserveError(ValueError):
    pass


def _image_size(data: bytes) -> tuple[int, int]:
    try:
        with Image.open(BytesIO(data)) as img:
            img.load()
            return img.size
    except UnidentifiedImageError as exc:
        raise ObserveError("无法读取这张图片") from exc


def build_report(image_bytes: bytes, capture: dict[str, Any]) -> dict[str, Any]:
    if len(image_bytes) > settings.max_upload_bytes:
        raise ObserveError("图片超过 4MB")
    if not image_bytes:
        raise ObserveError("没有收到图片")

    width, height = _image_size(image_bytes)
    # Drop pixels: only keep numbers we already extracted.
    image_bytes = b""

    capture_out = {
        "width": width,
        "height": height,
        "face_width_px": capture.get("face_width_px"),
        "sharpness": capture.get("sharpness"),
        "lighting": capture.get("lighting"),
        "face_count": capture.get("face_count"),
        "yaw_hint": capture.get("yaw_hint"),
        "quality_ok": bool(capture.get("quality_ok")),
        "quality_notes": capture.get("quality_notes") or [],
        "track_width": capture.get("track_width"),
        "track_height": capture.get("track_height"),
    }
    if not capture_out["quality_ok"]:
        raise ObserveError("拍摄未通过质检，未生成观察")

    provider = get_provider(settings.observe_mode)
    observed = provider.observe(b"", capture_out)

    return {
        "mode": settings.observe_mode,
        "version": settings.version,
        "disclaimer": DISCLAIMER,
        "adult_only": ADULT_ONLY,
        "session_only": True,
        "stores_original_image": False,
        "capture": capture_out,
        "cards": observed["cards"],
        "education": EDUCATION,
        "clinic": CLINIC_NOTE,
        "privacy_summary": {
            "sends_to_facepp_now": PRIVACY["sends_to_facepp_now"],
            "session_only_report": True,
        },
        "provider": observed.get("provider"),
        "provider_note": observed.get("note"),
    }
