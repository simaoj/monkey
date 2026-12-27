# Backend API Examples

## Quick Start

Start the backend (with recognizer running on port 5001):

```bash
npm install
npm run dev
```

## Example Requests

### 1. Recognize a Card from an Image

```bash
curl -X POST http://localhost:3000/api/cards/recognize \
  -F "image=@path/to/card.jpg" \
  --output recognition.json
```

**Response:**
```json
{
  "success": true,
  "count": 1,
  "results": [
    {
      "recognized": {
        "name": "Dark Magician",
        "nameConfidence": 0.98,
        "passcode": "46986414",
        "setCode": null,
        "languageHint": "en",
        "artPhash": "853d4a38f1c269bd",
        "engine": "apple_vision",
        "elapsedMs": 959
      },
      "resolved": {
        "id": 1,
        "name": "Dark Magician",
        "passcode": "46986414",
        "type": "Normal Monster",
        "frame_type": "normal",
        "attribute": "DARK",
        "race": "Spellcaster",
        "level": 7,
        "attack": 2500,
        "defense": 2100,
        "description": "The ultimate wizard in terms of attack and defense.",
        "image_url": "https://...",
        "archetype": null,
        "language": "en"
      },
      "confidence": 0.98
    }
  ]
}
```

### 2. Create a Deck

```bash
curl -X POST http://localhost:3000/api/decks \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Dragon Deck",
    "description": "Blue-Eyes White Dragon focused deck"
  }'
```

**Response:**
```json
{
  "success": true,
  "deck": {
    "id": 1,
    "name": "Dragon Deck",
    "description": "Blue-Eyes White Dragon focused deck",
    "created_at": "2024-12-20T10:00:00.000Z",
    "updated_at": "2024-12-20T10:00:00.000Z",
    "cards": []
  }
}
```

### 3. Search for a Card by Name

```bash
curl 'http://localhost:3000/api/cards/search?q=Dark+Magician&type=name'
```

### 4. Search for a Card by Passcode

```bash
curl 'http://localhost:3000/api/cards/search?q=46986414&type=passcode'
```

### 5. Add a Card to a Deck

First, search for the card ID, then add it:

```bash
curl -X POST http://localhost:3000/api/decks/1/cards \
  -H "Content-Type: application/json" \
  -d '{
    "cardId": 1,
    "quantity": 2
  }'
```

### 6. Get Deck Details

```bash
curl http://localhost:3000/api/decks/1
```

**Response:**
```json
{
  "success": true,
  "deck": {
    "id": 1,
    "name": "Dragon Deck",
    "description": "Blue-Eyes White Dragon focused deck",
    "created_at": "2024-12-20T10:00:00.000Z",
    "updated_at": "2024-12-20T10:00:00.000Z",
    "cards": [
      {
        "id": 2,
        "name": "Blue-Eyes White Dragon",
        "passcode": "89631139",
        "type": "Normal Monster",
        "attack": 3000,
        "defense": 2500,
        "quantity": 3,
        "position": null
      }
    ]
  }
}
```

### 7. Remove a Card from a Deck

```bash
curl -X DELETE http://localhost:3000/api/decks/1/cards/2
```

### 8. Get Random Cards

```bash
curl 'http://localhost:3000/api/cards/random/5'
```

### 9. Health Check

```bash
curl http://localhost:3000/health
```

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-12-20T10:00:00.000Z",
  "services": {
    "backend": {
      "status": "ok"
    },
    "recognizer": {
      "status": "ok",
      "engines": [
        {
          "name": "apple_vision",
          "available": true
        }
      ]
    }
  }
}
```

## Testing with Real Card

If you have a photo of a card:

```bash
# macOS
curl -X POST http://localhost:3000/api/cards/recognize \
  -F "image=@~/Pictures/card.jpg" \
  -H "Accept: application/json" | python3 -m json.tool

# Linux
curl -X POST http://localhost:3000/api/cards/recognize \
  -F "image=@~/Pictures/card.jpg" \
  -H "Accept: application/json" | jq .
```

## Workflow Example

1. **Take a photo** of a Yu-Gi-Oh card
2. **POST to `/api/cards/recognize`** with the image
3. **Backend calls Recognizer** (Flask service) for OCR
4. **Recognizer returns** name, passcode, set code, art phash
5. **Backend calls YGOPRODeck API** to resolve full card metadata
6. **Backend caches** the card in SQLite
7. **Response includes** both OCR results and resolved card data
8. **User can add** the card to a deck

## Docker Compose Workflow

```bash
# Start both services
docker-compose up

# In another terminal, test the backend
curl http://localhost:3000/health

# Upload a card photo
curl -X POST http://localhost:3000/api/cards/recognize \
  -F "image=@samples/card.jpeg"
```

## Troubleshooting

### "Cannot reach recognizer"

Make sure the Flask recognizer is running:
```bash
cd recognizer && uv run flask run --port 5001
```

Or check the URL in `.env`:
```bash
RECOGNIZER_URL=http://localhost:5001
```

### "No image provided"

Make sure you're using multipart form-data:
```bash
# Wrong (JSON)
curl -X POST http://localhost:3000/api/cards/recognize \
  -H "Content-Type: application/json" \
  -d '{"image": "..."}'

# Correct (multipart)
curl -X POST http://localhost:3000/api/cards/recognize \
  -F "image=@file.jpg"
```

### Database locked

If using SQLite in production with concurrent requests, consider PostgreSQL:
```bash
npm install pg
# Update db.js to use pg client
```
