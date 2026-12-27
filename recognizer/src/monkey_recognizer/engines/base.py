from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Literal

import numpy as np
from numpy.typing import NDArray

OCRHint = Literal["name", "setcode", "passcode"]
OCRResult = tuple[str, float]
ImageArray = NDArray[np.uint8]


class OCREngine(ABC):
    name: str

    @abstractmethod
    def read(self, image: ImageArray, hint: OCRHint) -> list[OCRResult]:
        """Return text/confidence pairs sorted from most to least likely."""
