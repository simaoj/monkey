from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, cast

import cv2
import yaml

from monkey_recognizer.engines.base import ImageArray


@dataclass(frozen=True, slots=True)
class Region:
    x: float
    y: float
    width: float
    height: float
    scale: int = 1


class RegionSet:
    def __init__(self, regions: dict[str, Region]) -> None:
        self.regions = regions

    @classmethod
    def load(cls, path: Path) -> RegionSet:
        with path.open(encoding="utf-8") as source:
            document: dict[str, Any] = yaml.safe_load(source)
        regions = {
            name: Region(
                x=float(values["x"]),
                y=float(values["y"]),
                width=float(values["width"]),
                height=float(values["height"]),
                scale=int(values.get("scale", 1)),
            )
            for name, values in document["regions"].items()
        }
        required = {"name", "art", "setcode", "passcode"}
        if missing := required - regions.keys():
            raise ValueError(f"missing regions: {', '.join(sorted(missing))}")
        return cls(regions)

    def crop(self, card: ImageArray, name: str, preprocess: bool = True) -> ImageArray:
        region = self.regions[name]
        height, width = card.shape[:2]
        left, top = round(region.x * width), round(region.y * height)
        right = round((region.x + region.width) * width)
        bottom = round((region.y + region.height) * height)
        crop = card[max(0, top) : min(height, bottom), max(0, left) : min(width, right)]
        if region.scale > 1:
            crop = cast(
                ImageArray,
                cv2.resize(
                    crop,
                    None,
                    fx=region.scale,
                    fy=region.scale,
                    interpolation=cv2.INTER_CUBIC,
                ),
            )
        if preprocess and name.startswith(("setcode", "passcode")):
            crop = cast(ImageArray, cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY))
            crop = cast(ImageArray, cv2.equalizeHist(crop))
        return crop
