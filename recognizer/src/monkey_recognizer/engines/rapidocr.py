from __future__ import annotations

from typing import Any

from .base import ImageArray, OCREngine, OCRHint, OCRResult


class RapidOCREngine(OCREngine):
    name = "rapidocr"

    def __init__(self) -> None:
        try:
            from rapidocr_onnxruntime import RapidOCR
        except ImportError as exc:
            raise RuntimeError("install the 'container' extra to use RapidOCR") from exc
        self._reader: Any = RapidOCR()

    def read(self, image: ImageArray, hint: OCRHint) -> list[OCRResult]:
        found, _elapsed = self._reader(image)
        if not found:
            return []
        results = [(str(item[1]).strip(), float(item[2])) for item in found if len(item) >= 3]
        return sorted((item for item in results if item[0]), key=lambda item: item[1], reverse=True)
