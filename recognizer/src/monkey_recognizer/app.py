from __future__ import annotations

from http import HTTPStatus
from typing import Any

import requests
from flask import Flask, Response, jsonify, request

from monkey_recognizer import __version__
from monkey_recognizer.config import Settings
from monkey_recognizer.engines.registry import EngineRegistry
from monkey_recognizer.pipeline.detection import InvalidImageError, decode_image
from monkey_recognizer.pipeline.hashing import perceptual_hash
from monkey_recognizer.pipeline.reader import CardReader
from monkey_recognizer.pipeline.regions import RegionSet


def _download_image(url: str, settings: Settings) -> bytes:
    with requests.get(
        url,
        timeout=settings.download_timeout_seconds,
        stream=True,
        allow_redirects=True,
    ) as response:
        response.raise_for_status()
        content_length = int(response.headers.get("content-length", "0"))
        if content_length > settings.max_download_bytes:
            raise ValueError("remote image exceeds the size limit")
        chunks: list[bytes] = []
        received = 0
        for chunk in response.iter_content(chunk_size=64 * 1024):
            received += len(chunk)
            if received > settings.max_download_bytes:
                raise ValueError("remote image exceeds the size limit")
            chunks.append(chunk)
        return b"".join(chunks)


def create_app(
    settings: Settings | None = None,
    registry: EngineRegistry | None = None,
) -> Flask:
    resolved_settings = settings or Settings.from_env()
    resolved_registry = registry or EngineRegistry(resolved_settings.engines)
    regions = RegionSet.load(resolved_settings.regions_path)
    reader = CardReader(
        regions=regions,
        engines=resolved_registry.engines,
        min_confidence=resolved_settings.min_confidence,
    )
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 50 * 1024 * 1024

    @app.get("/health")
    def health() -> Response:
        payload = {
            "status": "ok" if resolved_registry.engines else "degraded",
            "version": __version__,
            "engines": [
                {
                    "name": status.name,
                    "available": status.available,
                    "detail": status.detail,
                }
                for status in resolved_registry.statuses
            ],
        }
        return jsonify(payload)

    @app.post("/read")
    def read_cards() -> tuple[Response, int] | Response:
        files = request.files.getlist("image")
        if not files:
            return jsonify({"error": "multipart field 'image' is required"}), HTTPStatus.BAD_REQUEST
        debug = request.args.get("debug") == "1"
        output: list[dict[str, object]] = []
        try:
            for uploaded in files:
                if not uploaded.filename:
                    continue
                output.extend(item.to_dict() for item in reader.read_bytes(uploaded.read(), debug))
        except InvalidImageError as exc:
            return jsonify({"error": str(exc)}), HTTPStatus.UNPROCESSABLE_ENTITY
        return jsonify(output)

    @app.post("/hash")
    def hash_image() -> tuple[Response, int] | Response:
        uploaded = request.files.get("image")
        try:
            if uploaded is not None:
                data = uploaded.read()
            else:
                body: dict[str, Any] = request.get_json(silent=True) or {}
                url = body.get("image_url")
                if not isinstance(url, str) or not url:
                    return (
                        jsonify({"error": "provide multipart 'image' or JSON 'image_url'"}),
                        HTTPStatus.BAD_REQUEST,
                    )
                data = _download_image(url, resolved_settings)
            return jsonify({"art_phash": perceptual_hash(decode_image(data))})
        except (InvalidImageError, ValueError, requests.RequestException) as exc:
            return jsonify({"error": str(exc)}), HTTPStatus.UNPROCESSABLE_ENTITY

    return app


def main() -> None:
    create_app().run(host="0.0.0.0", port=5001)


if __name__ == "__main__":
    main()
