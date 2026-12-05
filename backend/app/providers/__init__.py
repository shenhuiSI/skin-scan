from .base import ObservationProvider
from .mock import MockProvider
from .facepp import FaceppProvider


def get_provider(mode: str) -> ObservationProvider:
    if mode == "facepp":
        return FaceppProvider()
    return MockProvider()
