from __future__ import annotations

import io
from pathlib import Path

import cv2
import numpy as np

from monkey_recognizer.app import create_app
from monkey_recognizer.config import Settings
from monkey_recognizer.engines.base import ImageArray, OCREngine, OCRHint, OCRResult
from monkey_recognizer.engines.registry import EngineRegistry


class FakeEngine(OCREngine):
    name = "fake"

    def read(self, image: ImageArray, hint: OCRHint) -> list[OCRResult]:
        values = {
            "name": ("DARK MAGICIAN GIRL", 0.93),
            "setcode": ("LED6-EN000", 0.98),
            "passcode": ("38033121", 0.99),
        }
        return [values[hint]]


def _encoded_card() -> bytes:
    card = np.full((1720, 1180, 3), 180, dtype=np.uint8)
    success, encoded = cv2.imencode(".jpg", card)
    assert success
    return encoded.tobytes()


def _app():
    root = Path(__file__).resolve().parents[1]
    settings = Settings(
        engines=("fake",),
        min_confidence=0.75,
        regions_path=root / "regions.yaml",
    )
    registry = EngineRegistry(("fake",), factories={"fake": FakeEngine})
    return create_app(settings, registry)


def test_read_returns_stable_list_contract() -> None:
    client = _app().test_client()
    response = client.post(
        "/read",
        data={"image": (io.BytesIO(_encoded_card()), "card.jpg")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 200
    body = response.get_json()
    assert isinstance(body, list)
    assert body[0]["passcode_text"] == "38033121"
    assert body[0]["language_hint"] == "en"
    assert body[0]["engine"] == "fake"
    assert "debug_crops" not in body[0]


def test_debug_read_includes_crops() -> None:
    client = _app().test_client()
    response = client.post(
        "/read?debug=1",
        data={"image": (io.BytesIO(_encoded_card()), "card.jpg")},
        content_type="multipart/form-data",
    )
    assert set(response.get_json()[0]["debug_crops"]) == {
        "name",
        "setcode",
        "passcode",
        "art",
    }


def test_hash_accepts_multipart_image() -> None:
    client = _app().test_client()
    response = client.post(
        "/hash",
        data={"image": (io.BytesIO(_encoded_card()), "card.jpg")},
        content_type="multipart/form-data",
    )
    assert response.status_code == 200
    assert len(response.get_json()["art_phash"]) == 16


def test_health_reports_engine() -> None:
    response = _app().test_client().get("/health")
    assert response.status_code == 200
    assert response.get_json()["engines"][0]["name"] == "fake"
