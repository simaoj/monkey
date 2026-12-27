from __future__ import annotations

import base64
import time
from collections.abc import Callable
from dataclasses import asdict, dataclass

import cv2

from monkey_recognizer.engines.base import ImageArray, OCREngine, OCRHint

from .detection import decode_image, detect_and_normalize
from .formats import normalize_passcode, normalize_set_code
from .hashing import perceptual_hash
from .language import infer_language
from .regions import RegionSet


@dataclass(slots=True)
class ReadResult:
    name_text: str | None
    name_confidence: float | None
    passcode_text: str | None
    set_code_text: str | None
    language_hint: str | None
    art_phash: str
    engine: str | None
    elapsed_ms: int
    debug_crops: dict[str, str] | None = None

    def to_dict(self) -> dict[str, object]:
        value = asdict(self)
        if self.debug_crops is None:
            value.pop("debug_crops")
        return value


class CardReader:
    def __init__(
        self,
        regions: RegionSet,
        engines: list[OCREngine],
        min_confidence: float,
    ) -> None:
        self.regions = regions
        self.engines = engines
        self.min_confidence = min_confidence

    def _read_region(
        self, image: ImageArray, hint: OCRHint
    ) -> tuple[str | None, float | None, str | None]:
        best: tuple[str, float, str] | None = None
        for engine in self.engines:
            candidates = engine.read(image, hint)
            if not candidates:
                continue
            text, confidence = candidates[0]
            if best is None or confidence > best[1]:
                best = (text, confidence, engine.name)
            if confidence >= self.min_confidence:
                return text, confidence, engine.name
        return best if best is not None else (None, None, None)

    def _read_formatted_regions(
        self,
        card: ImageArray,
        region_names: tuple[str, ...],
        hint: OCRHint,
        normalizer: Callable[[str | None], str | None],
    ) -> tuple[str | None, str | None]:
        """Try every OCR observation in each layout-specific region."""
        best: tuple[str, float, str] | None = None
        for region_name in region_names:
            if region_name not in self.regions.regions:
                continue
            crop = self.regions.crop(card, region_name)
            for engine in self.engines:
                for text, confidence in engine.read(crop, hint):
                    normalized = normalizer(text)
                    if normalized is None:
                        continue
                    if confidence >= self.min_confidence:
                        return normalized, engine.name
                    if best is None or confidence > best[1]:
                        best = (normalized, confidence, engine.name)
        return (best[0], best[2]) if best is not None else (None, None)

    @staticmethod
    def _encode_debug_crop(image: ImageArray) -> str:
        success, encoded = cv2.imencode(".jpg", image, [cv2.IMWRITE_JPEG_QUALITY, 90])
        if not success:
            raise RuntimeError("could not encode debug crop")
        return base64.b64encode(encoded.tobytes()).decode("ascii")

    def read_bytes(self, data: bytes, debug: bool = False) -> list[ReadResult]:
        started = time.perf_counter()
        image = decode_image(data)
        cards = detect_and_normalize(image)
        detection_elapsed = time.perf_counter() - started
        results: list[ReadResult] = []
        for index, card in enumerate(cards):
            card_started = time.perf_counter()
            name_crop = self.regions.crop(card, "name")
            set_crop = self.regions.crop(card, "setcode")
            passcode_crop = self.regions.crop(card, "passcode")
            art_crop = self.regions.crop(card, "art", preprocess=False)

            name, name_confidence, name_engine = self._read_region(name_crop, "name")
            set_code, set_engine = self._read_formatted_regions(
                card,
                ("setcode", "setcode_pendulum", "setcode_band"),
                "setcode",
                normalize_set_code,
            )
            passcode, passcode_engine = self._read_formatted_regions(
                card,
                ("passcode", "passcode_band"),
                "passcode",
                normalize_passcode,
            )
            debug_crops = None
            if debug:
                debug_crops = {
                    "name": self._encode_debug_crop(name_crop),
                    "setcode": self._encode_debug_crop(set_crop),
                    "passcode": self._encode_debug_crop(passcode_crop),
                    "art": self._encode_debug_crop(art_crop),
                }
            results.append(
                ReadResult(
                    name_text=name,
                    name_confidence=name_confidence,
                    passcode_text=passcode,
                    set_code_text=set_code,
                    language_hint=infer_language(set_code, name),
                    art_phash=perceptual_hash(art_crop),
                    engine=name_engine or set_engine or passcode_engine,
                    elapsed_ms=round(
                        (
                            time.perf_counter()
                            - card_started
                            + (detection_elapsed if index == 0 else 0)
                        )
                        * 1000
                    ),
                    debug_crops=debug_crops,
                )
            )
        return results
