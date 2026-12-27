from __future__ import annotations

from typing import Any

import cv2
from PIL import Image

from .base import ImageArray, OCREngine, OCRHint, OCRResult


class AppleVisionEngine(OCREngine):
    name = "apple_vision"

    def __init__(self) -> None:
        try:
            from ocrmac import ocrmac
        except ImportError as exc:
            raise RuntimeError("install the 'macos' extra to use Apple Vision") from exc
        self._ocrmac: Any = ocrmac

    def read(self, image: ImageArray, hint: OCRHint) -> list[OCRResult]:
        rgb = cv2.cvtColor(image, cv2.COLOR_GRAY2RGB) if image.ndim == 2 else cv2.cvtColor(
            image, cv2.COLOR_BGR2RGB
        )
        reader = self._ocrmac.OCR(
            Image.fromarray(rgb),
            recognition_level="accurate",
            language_preference=["pt-BR", "en-US"],
        )
        found = reader.recognize()
        results: list[OCRResult] = []
        for item in found:
            if len(item) >= 2:
                results.append((str(item[0]).strip(), float(item[1])))
        return sorted((item for item in results if item[0]), key=lambda item: item[1], reverse=True)
