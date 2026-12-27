from __future__ import annotations

from typing import cast

import cv2
import numpy as np
from numpy.typing import NDArray

from monkey_recognizer.engines.base import ImageArray

CARD_WIDTH = 1180
CARD_HEIGHT = 1720
CARD_RATIO = CARD_WIDTH / CARD_HEIGHT


class InvalidImageError(ValueError):
    pass


def decode_image(data: bytes) -> ImageArray:
    encoded = np.frombuffer(data, dtype=np.uint8)
    image = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if image is None:
        raise InvalidImageError("the uploaded file is not a decodable image")
    return cast(ImageArray, image)


def _is_precropped(image: ImageArray) -> bool:
    height, width = image.shape[:2]
    ratio = min(width, height) / max(width, height)
    return bool(abs(ratio - CARD_RATIO) / CARD_RATIO <= 0.06)


def _order_points(points: NDArray[np.float32]) -> NDArray[np.float32]:
    ordered = np.zeros((4, 2), dtype=np.float32)
    sums = points.sum(axis=1)
    differences = np.diff(points, axis=1).reshape(-1)
    ordered[0] = points[np.argmin(sums)]
    ordered[2] = points[np.argmax(sums)]
    ordered[1] = points[np.argmin(differences)]
    ordered[3] = points[np.argmax(differences)]
    return ordered


def _warp(image: ImageArray, points: NDArray[np.float32]) -> ImageArray:
    top_left, top_right, bottom_right, bottom_left = _order_points(points)
    horizontal = np.linalg.norm(top_right - top_left) + np.linalg.norm(bottom_right - bottom_left)
    vertical = np.linalg.norm(bottom_left - top_left) + np.linalg.norm(bottom_right - top_right)
    if horizontal > vertical:
        points = np.roll(_order_points(points), -1, axis=0)
        top_left, top_right, bottom_right, bottom_left = points
    destination = np.array(
        [
            [0, 0],
            [CARD_WIDTH - 1, 0],
            [CARD_WIDTH - 1, CARD_HEIGHT - 1],
            [0, CARD_HEIGHT - 1],
        ],
        dtype=np.float32,
    )
    source = np.array([top_left, top_right, bottom_right, bottom_left], dtype=np.float32)
    matrix = cv2.getPerspectiveTransform(source, destination)
    return cast(
        ImageArray,
        cv2.warpPerspective(image, matrix, (CARD_WIDTH, CARD_HEIGHT)),
    )


def _intersection_over_union(
    first: tuple[int, int, int, int], second: tuple[int, int, int, int]
) -> float:
    ax, ay, aw, ah = first
    bx, by, bw, bh = second
    left, top = max(ax, bx), max(ay, by)
    right, bottom = min(ax + aw, bx + bw), min(ay + ah, by + bh)
    intersection = max(0, right - left) * max(0, bottom - top)
    union = aw * ah + bw * bh - intersection
    return intersection / union if union else 0.0


def _center_card_crop(image: ImageArray) -> ImageArray:
    """Best-effort fallback for a centered card when no contour closes cleanly."""
    height, width = image.shape[:2]
    if width / height > CARD_RATIO:
        crop_width = round(height * CARD_RATIO)
        left = (width - crop_width) // 2
        cropped = image[:, left : left + crop_width]
    else:
        crop_height = round(width / CARD_RATIO)
        top = (height - crop_height) // 2
        cropped = image[top : top + crop_height, :]
    return cast(
        ImageArray,
        cv2.resize(cropped, (CARD_WIDTH, CARD_HEIGHT), interpolation=cv2.INTER_AREA),
    )


def detect_and_normalize(image: ImageArray) -> list[ImageArray]:
    if _is_precropped(image):
        portrait = (
            cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE)
            if image.shape[1] > image.shape[0]
            else image
        )
        normalized = cv2.resize(
            portrait, (CARD_WIDTH, CARD_HEIGHT), interpolation=cv2.INTER_AREA
        )
        return [cast(ImageArray, normalized)]

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 50, 150)
    edges = cv2.morphologyEx(
        edges, cv2.MORPH_CLOSE, np.ones((7, 7), dtype=np.uint8), iterations=2
    )
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    image_area = image.shape[0] * image.shape[1]
    candidates: list[tuple[float, NDArray[np.float32], tuple[int, int, int, int]]] = []
    for contour in contours:
        area = cv2.contourArea(contour)
        if area < image_area * 0.08:
            continue
        perimeter = cv2.arcLength(contour, True)
        polygon = cv2.approxPolyDP(contour, 0.02 * perimeter, True)
        if len(polygon) != 4 or not cv2.isContourConvex(polygon):
            continue
        raw_x, raw_y, raw_width, raw_height = cv2.boundingRect(polygon)
        rect = (int(raw_x), int(raw_y), int(raw_width), int(raw_height))
        short, long = sorted((rect[2], rect[3]))
        ratio = short / long if long else 0
        if 0.55 <= ratio <= 0.80:
            candidates.append((area, polygon.reshape(4, 2).astype(np.float32), rect))

    selected: list[tuple[NDArray[np.float32], tuple[int, int, int, int]]] = []
    for _area, points, rect in sorted(candidates, key=lambda item: item[0], reverse=True):
        if any(_intersection_over_union(rect, used_rect) > 0.75 for _, used_rect in selected):
            continue
        selected.append((points, rect))

    if not selected:
        portrait = (
            cv2.rotate(image, cv2.ROTATE_90_CLOCKWISE)
            if image.shape[1] > image.shape[0]
            else image
        )
        return [_center_card_crop(cast(ImageArray, portrait))]

    selected.sort(key=lambda item: (item[1][1], item[1][0]))
    return [_warp(image, points) for points, _rect in selected]
