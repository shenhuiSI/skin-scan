from typing import Any

from ..templates import CARDS, CANDIDATE_ORDER, GENERAL_CARE
from .base import ObservationProvider

# Fixture mix: three observed, one cannot_judge — so the UI can be reviewed in both states.
MOCK_STATUS = {
    "pore_visibility": "observed",
    "texture_visibility": "observed",
    "local_uneven_tone": "cannot_judge",
    "local_redness": "observed",
}


class MockProvider(ObservationProvider):
    name = "mock"

    def observe(self, image_bytes: bytes, capture: dict[str, Any]) -> dict[str, Any]:
        del image_bytes  # bytes are not kept, not hashed, not logged
        cards = []
        for key in CANDIDATE_ORDER:
            spec = CARDS[key]
            status = MOCK_STATUS[key]
            if status == "observed":
                cards.append(
                    {
                        "id": key,
                        "title": spec["title"],
                        "status": "observed",
                        "seen": spec["mock_observed"],
                        "limits": spec["limits"],
                        "care": spec["care"],
                    }
                )
            else:
                cards.append(
                    {
                        "id": key,
                        "title": spec["title"],
                        "status": "cannot_judge",
                        "seen": "本次无法判断",
                        "limits": spec["mock_missing_reason"] + " " + spec["limits"],
                        "care": GENERAL_CARE,
                    }
                )
        return {"provider": self.name, "cards": cards, "raw_fields_present": []}
