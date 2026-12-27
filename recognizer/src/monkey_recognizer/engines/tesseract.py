from __future__ import annotations

from typing import Any

from .base import ImageArray, OCREngine, OCRHint, OCRResult


class TesseractEngine(OCREngine):
    name = "tesseract"

    def __init__(self) -> None:
        try:
            import pytesseract
        except ImportError as exc:
            raise RuntimeError("install the 'tesseract' extra to use Tesseract") from exc
        self._pytesseract: Any = pytesseract

    def read(self, image: ImageArray, hint: OCRHint) -> list[OCRResult]:
        config = "--psm 7"
        if hint == "passcode":
            config += " -c tessedit_char_whitelist=0123456789OIGS"
        data = self._pytesseract.image_to_data(
            image,
            lang="por+eng",
            config=config,
            output_type=self._pytesseract.Output.DICT,
        )
        words: list[str] = []
        confidences: list[float] = []
        for text, confidence in zip(data["text"], data["conf"], strict=True):
            value = str(text).strip()
            score = float(confidence)
            if value and score >= 0:
                words.append(value)
                confidences.append(score / 100)
        if not words:
            return []
        return [(" ".join(words), sum(confidences) / len(confidences))]
