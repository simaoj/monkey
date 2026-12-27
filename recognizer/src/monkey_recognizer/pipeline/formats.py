from __future__ import annotations

import re
from typing import cast

PASSCODE_PATTERN = re.compile(r"^\d{8}$")
SET_CODE_PATTERN = re.compile(r"^[A-Z0-9]{3,4}-[A-Z]{2}\d{3}$")

_DIGIT_REPLACEMENTS: dict[str, int | str | None] = {
    "O": "0",
    "I": "1",
    "L": "1",
    "G": "6",
    "S": "5",
}
_LETTER_REPLACEMENTS: dict[str, int | str | None] = {
    "0": "O",
    "1": "I",
    "6": "G",
    "5": "S",
}
TO_DIGIT = str.maketrans(_DIGIT_REPLACEMENTS)
TO_LETTER = str.maketrans(_LETTER_REPLACEMENTS)


def normalize_passcode(value: str | None) -> str | None:
    if not value:
        return None
    for token in re.findall(r"[A-Z0-9]+", value.upper()):
        candidate = cast(str, token.translate(TO_DIGIT))
        if PASSCODE_PATTERN.fullmatch(candidate):
            return candidate
    return None


def normalize_set_code(value: str | None) -> str | None:
    if not value:
        return None
    compact = re.sub(r"\s+", "", value.upper())
    compact = compact.replace("–", "-").replace("—", "-").replace("_", "-")
    match = re.search(r"([A-Z0-9]{3,4})-?([A-Z0-9]{2})([A-Z0-9]{3})", compact)
    if not match:
        return None
    prefix, language, serial = match.groups()
    lang_normalized = cast(str, language.translate(TO_LETTER))
    serial_normalized = cast(str, serial.translate(TO_DIGIT))
    candidate = f"{prefix}-{lang_normalized}{serial_normalized}"
    return candidate if SET_CODE_PATTERN.fullmatch(candidate) else None
