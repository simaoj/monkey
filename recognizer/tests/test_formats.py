from monkey_recognizer.pipeline.formats import normalize_passcode, normalize_set_code


def test_normalizes_passcode_confusions() -> None:
    assert normalize_passcode("38O33I2I") == "38033121"
    assert normalize_passcode("58707981 1st Edition") == "58707981"


def test_rejects_invalid_passcode() -> None:
    assert normalize_passcode("1234") is None


def test_normalizes_set_code_by_position() -> None:
    assert normalize_set_code("LED6-EN00O") == "LED6-EN000"
    assert normalize_set_code("LED6-PT0O1") == "LED6-PT001"


def test_rejects_invalid_set_code() -> None:
    assert normalize_set_code("not-a-code") is None
