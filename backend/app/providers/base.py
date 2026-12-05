from abc import ABC, abstractmethod
from typing import Any


class ObservationProvider(ABC):
    name: str

    @abstractmethod
    def observe(self, image_bytes: bytes, capture: dict[str, Any]) -> dict[str, Any]:
        """Return cards. Must not persist image_bytes."""
