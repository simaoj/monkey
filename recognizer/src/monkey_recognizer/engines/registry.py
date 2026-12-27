from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass

from .apple_vision import AppleVisionEngine
from .base import OCREngine
from .rapidocr import RapidOCREngine
from .tesseract import TesseractEngine

EngineFactory = Callable[[], OCREngine]

FACTORIES: dict[str, EngineFactory] = {
    "apple_vision": AppleVisionEngine,
    "rapidocr": RapidOCREngine,
    "tesseract": TesseractEngine,
}


@dataclass(frozen=True, slots=True)
class EngineStatus:
    name: str
    available: bool
    detail: str | None = None


class EngineRegistry:
    def __init__(
        self,
        requested: Iterable[str],
        factories: dict[str, EngineFactory] | None = None,
    ) -> None:
        available_factories = factories or FACTORIES
        self.engines: list[OCREngine] = []
        self.statuses: list[EngineStatus] = []
        for name in requested:
            factory = available_factories.get(name)
            if factory is None:
                self.statuses.append(EngineStatus(name, False, "unknown engine"))
                continue
            try:
                self.engines.append(factory())
                self.statuses.append(EngineStatus(name, True))
            except (ImportError, RuntimeError, OSError) as exc:
                self.statuses.append(EngineStatus(name, False, str(exc)))
