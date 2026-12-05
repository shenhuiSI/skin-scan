from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.providers.mock import MOCK_STATUS

client = TestClient(app)


def _jpeg() -> bytes:
    buf = BytesIO()
    Image.new("RGB", (800, 600), (190, 150, 140)).save(buf, format="JPEG")
    return buf.getvalue()


def test_health_and_privacy():
    health = client.get("/api/health").json()
    assert health["ok"] is True
    assert health["mode"] == "mock"
    privacy = client.get("/api/privacy").json()
    assert privacy["stores_original_image"] is False
    assert privacy["sends_to_facepp_now"] is False
    assert privacy["session_only_report"] is True


def test_observe_mock_cards_have_no_scores():
    files = {"photo": ("face.jpg", _jpeg(), "image/jpeg")}
    data = {
        "capture": '{"quality_ok": true, "face_width_px": 360, "track_width": 1280, "track_height": 720}'
    }
    res = client.post("/api/observe", files=files, data=data)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["mode"] == "mock"
    assert body["session_only"] is True
    assert body["stores_original_image"] is False
    ids = [c["id"] for c in body["cards"]]
    assert ids == [
        "pore_visibility",
        "texture_visibility",
        "local_uneven_tone",
        "local_redness",
    ]
    for card in body["cards"]:
        assert "score" not in card
        assert "value" not in card
        expected = MOCK_STATUS[card["id"]]
        assert card["status"] == expected
        if expected == "cannot_judge":
            assert card["seen"] == "本次无法判断"
    assert body["education"][0]["id"] == "oil_water"


def test_demo_report_endpoint():
    body = client.get("/api/demo-report").json()
    assert body["mode"] == "mock"
    assert any(c["status"] == "cannot_judge" for c in body["cards"])
    assert all("score" not in c for c in body["cards"])


def test_reject_failed_quality():
    files = {"photo": ("face.jpg", _jpeg(), "image/jpeg")}
    data = {"capture": '{"quality_ok": false}'}
    res = client.post("/api/observe", files=files, data=data)
    assert res.status_code == 422
