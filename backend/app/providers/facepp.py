from typing import Any

from ..templates import CARDS, CANDIDATE_ORDER, GENERAL_CARE
from .base import ObservationProvider


class FaceppProvider(ObservationProvider):
    """Does not call the network until mapping is verified against a real response.

    Public docs are not acceptance. Unmapped candidates stay cannot_judge.
    """

    name = "facepp"

    def observe(self, image_bytes: bytes, capture: dict[str, Any]) -> dict[str, Any]:
        del image_bytes, capture
        cards = []
        for key in CANDIDATE_ORDER:
            spec = CARDS[key]
            cards.append(
                {
                    "id": key,
                    "title": spec["title"],
                    "status": "cannot_judge",
                    "seen": "本次无法判断",
                    "limits": (
                        "Face++ 实测尚未完成字段映射。公开产品页不能代替实际 JSON 验收。"
                        + spec["limits"]
                    ),
                    "care": GENERAL_CARE,
                }
            )
        return {
            "provider": self.name,
            "cards": cards,
            "raw_fields_present": [],
            "note": "SKIN_OBSERVE_MODE=facepp 已选中，但未发送请求。见 docs/facepp-mapping.md。",
        }
