from __future__ import annotations

import cv2
import imagehash
from PIL import Image

from monkey_recognizer.engines.base import ImageArray


def perceptual_hash(image: ImageArray) -> str:
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    return str(imagehash.phash(Image.fromarray(rgb)))
