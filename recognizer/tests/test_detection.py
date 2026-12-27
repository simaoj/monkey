import cv2
import numpy as np

from monkey_recognizer.pipeline.detection import CARD_HEIGHT, CARD_WIDTH, detect_and_normalize


def test_precropped_card_is_normalized() -> None:
    image = np.zeros((860, 590, 3), dtype=np.uint8)
    cards = detect_and_normalize(image)
    assert len(cards) == 1
    assert cards[0].shape[:2] == (CARD_HEIGHT, CARD_WIDTH)


def test_detects_card_inside_photo() -> None:
    image = np.full((1200, 1600, 3), 230, dtype=np.uint8)
    points = np.array([[430, 100], [1050, 160], [980, 1080], [350, 1010]], dtype=np.int32)
    cv2.fillConvexPoly(image, points, (30, 30, 30))
    cv2.polylines(image, [points], True, (0, 0, 0), 12)
    cards = detect_and_normalize(image)
    assert len(cards) == 1
    assert cards[0].shape[:2] == (CARD_HEIGHT, CARD_WIDTH)


def test_fallback_center_crops_instead_of_stretching_photo() -> None:
    image = np.zeros((1400, 800, 3), dtype=np.uint8)
    image[:17] = 255
    image[-17:] = 255

    card = detect_and_normalize(image)[0]

    assert not np.any(card[0] == 255)
    assert not np.any(card[-1] == 255)
