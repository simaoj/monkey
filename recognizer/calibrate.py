from __future__ import annotations

import argparse
from pathlib import Path

import cv2

from monkey_recognizer.pipeline.detection import decode_image, detect_and_normalize
from monkey_recognizer.pipeline.regions import RegionSet

COLORS = {
    "name": (0, 255, 0),
    "art": (255, 0, 0),
    "setcode": (0, 165, 255),
    "setcode_pendulum": (0, 215, 255),
    "setcode_band": (0, 120, 200),
    "passcode": (0, 0, 255),
    "passcode_band": (120, 0, 255),
}


def draw_regions(source: Path, destination: Path, regions: RegionSet) -> None:
    cards = detect_and_normalize(decode_image(source.read_bytes()))
    destination.mkdir(parents=True, exist_ok=True)
    for index, card in enumerate(cards, start=1):
        height, width = card.shape[:2]
        canvas = card.copy()
        for name, region in regions.regions.items():
            left, top = round(region.x * width), round(region.y * height)
            right = round((region.x + region.width) * width)
            bottom = round((region.y + region.height) * height)
            color = COLORS.get(name, (255, 255, 255))
            cv2.rectangle(canvas, (left, top), (right, bottom), color, 3)
            cv2.putText(
                canvas,
                name,
                (left, max(25, top - 8)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.8,
                color,
                2,
            )
        output = destination / f"{source.stem}-card-{index}.jpg"
        if not cv2.imwrite(str(output), canvas):
            raise RuntimeError(f"could not write {output}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Draw configured OCR regions over sample cards")
    parser.add_argument("--samples", type=Path, default=Path("samples"))
    parser.add_argument("--output", type=Path, default=Path("calibration-output"))
    parser.add_argument("--regions", type=Path, default=Path("regions.yaml"))
    args = parser.parse_args()
    regions = RegionSet.load(args.regions)
    files = sorted(
        path
        for pattern in ("*.jpg", "*.jpeg", "*.png", "*.webp")
        for path in args.samples.glob(pattern)
    )
    if not files:
        raise SystemExit(f"no images found in {args.samples}")
    for source in files:
        draw_regions(source, args.output, regions)
    print(f"Wrote calibration images to {args.output}")


if __name__ == "__main__":
    main()
