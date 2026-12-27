from __future__ import annotations

import re
import unicodedata

PORTUGUESE_WORDS = {
    "a",
    "as",
    "de",
    "do",
    "da",
    "das",
    "dos",
    "e",
    "feiticeiro",
    "feiticeira",
    "dragao",
    "mago",
    "negro",
    "olhos",
}


def infer_language(set_code: str | None, name: str | None) -> str | None:
    if set_code:
        marker = set_code.split("-", maxsplit=1)[1][:2]
        if marker == "EN":
            return "en"
        if marker == "PT":
            return "pt"
    if not name:
        return None
    if any(unicodedata.category(char) == "Mn" for char in unicodedata.normalize("NFD", name)):
        return "pt"
    normalized = unicodedata.normalize("NFD", name.lower())
    normalized = "".join(char for char in normalized if unicodedata.category(char) != "Mn")
    words = set(re.findall(r"[a-z]+", normalized))
    return "pt" if words & PORTUGUESE_WORDS else None
