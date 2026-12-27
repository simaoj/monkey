from monkey_recognizer.pipeline.language import infer_language


def test_language_comes_from_set_code() -> None:
    assert infer_language("LED6-EN000", "anything") == "en"
    assert infer_language("LED6-PT000", "anything") == "pt"


def test_language_uses_portuguese_name_clues() -> None:
    assert infer_language(None, "Dragão Branco de Olhos Azuis") == "pt"
    assert infer_language(None, "Dark Magician Girl") is None
