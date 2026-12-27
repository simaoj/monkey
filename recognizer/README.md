# monkey-recognizer

Serviço local e sem estado que transforma imagens de cartas de Yu-Gi-Oh! em leituras aproximadas
e pistas visuais. Ele **não** possui uma base de cartas e não decide a identidade final.

## Requisitos

- Python 3.12
- `uv`
- macOS para Apple Vision, ou RapidOCR em qualquer plataforma suportada

## Instalação

No macOS, com Apple Vision:

```bash
uv sync --extra macos --extra dev
```

Para RapidOCR:

```bash
uv sync --extra container --extra dev
```

Tesseract é opcional e também requer os idiomas `por` e `eng` instalados no sistema:

```bash
uv sync --extra tesseract
```

## Execução

Os comandos abaixo partem do diretório `recognizer/`:

```bash
cd recognizer
cp .env.example .env
uv run monkey-recognizer
```

O serviço escuta em `http://localhost:5001`.

```bash
curl http://localhost:5001/health
curl -F 'image=@samples/card.jpeg' http://localhost:5001/read
curl -F 'image=@samples/card.jpeg' 'http://localhost:5001/read?debug=1'
curl -F 'image=@samples/card.jpeg' http://localhost:5001/hash
```

Várias imagens podem ser enviadas repetindo o campo:

```bash
curl -F 'image=@one.jpg' -F 'image=@two.jpg' http://localhost:5001/read
```

`/read` sempre retorna uma lista, pois cada foto também pode conter várias cartas.

## Engines

Configure a ordem:

```dotenv
MONKEY_OCR_ENGINES=apple_vision,rapidocr,tesseract
MONKEY_OCR_MIN_CONFIDENCE=0.75
```

Cada região tenta as engines na ordem configurada. Ao atingir o limiar, as engines seguintes não
são executadas. Dependências ausentes são mostradas em `/health`, sem impedir o processo de subir.

## Calibração

As regiões relativas ficam em `regions.yaml`. Para desenhá-las sobre as imagens em `samples/`:

```bash
uv run python calibrate.py
```

Os resultados são gravados em `calibration-output/`. Ajuste `x`, `y`, `width` e `height` entre 0 e
1. Código de set e passcode usam `scale: 4` e são convertidos para tons de cinza.

O corpus esperado usa `samples/labels.csv` no formato:

```csv
filename,passcode
card-en.jpg,38033121
```

Imagens reais não são versionadas nesta primeira entrega.

## Qualidade

```bash
uv run ruff check .
uv run mypy src
uv run pytest
```

As coordenadas iniciais devem ser recalibradas com scans e fotos reais antes de medir os critérios
de acurácia.
