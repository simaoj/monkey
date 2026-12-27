from __future__ import annotations

import os
import platform
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv


def _default_engines() -> tuple[str, ...]:
    if platform.system() == "Darwin":
        return ("apple_vision", "rapidocr")
    return ("rapidocr",)


@dataclass(frozen=True, slots=True)
class Settings:
    engines: tuple[str, ...]
    min_confidence: float
    regions_path: Path
    max_download_bytes: int = 15 * 1024 * 1024
    download_timeout_seconds: float = 10.0

    @classmethod
    def from_env(cls) -> Settings:
        load_dotenv()
        configured = os.getenv("MONKEY_OCR_ENGINES")
        engines = (
            tuple(item.strip() for item in configured.split(",") if item.strip())
            if configured
            else _default_engines()
        )
        confidence = float(os.getenv("MONKEY_OCR_MIN_CONFIDENCE", "0.75"))
        if not 0 <= confidence <= 1:
            raise ValueError("MONKEY_OCR_MIN_CONFIDENCE must be between 0 and 1")
        default_regions = Path(__file__).resolve().parents[2] / "regions.yaml"
        regions_path = Path(os.getenv("MONKEY_REGIONS_PATH", default_regions))
        return cls(
            engines=engines,
            min_confidence=confidence,
            regions_path=regions_path,
        )
