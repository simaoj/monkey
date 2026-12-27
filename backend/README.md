# Monkey Backend

Yu-Gi-Oh! deck manager backend with YGOPRODeck integration and OCR-based card recognition.

## Features

- **Card Recognition**: Upload images of physical Yu-Gi-Oh cards and automatically identify them
- **YGOPRODeck Integration**: Resolve card identities against the official YGOPRODeck database
- **Deck Management**: Create, manage, and organize deck lists
- **Search**: Find cards by name, passcode, or fuzzy matching
- **Health Monitoring**: Check service status and connectivity

## Setup

### Requirements

- Node.js 18+
- Monkey Recognizer service running on port 5001

### Installation

```bash
npm install
cp .env.example .env
```

### Configuration

Edit `.env` to match your environment:

```bash
PORT=3000
RECOGNIZER_URL=http://localhost:5001
CORS_ORIGIN=http://localhost:3001
DB_PATH=./data/cards.db
```

### Running Locally

```bash
# Development with auto-reload
npm run dev

# Production
npm start
```

The backend will be available at `http://localhost:3000`.

## API Endpoints

### Health Check

```bash
GET /health
```

Returns service status and connectivity to the recognizer.

### Card Recognition

```bash
POST /api/cards/recognize
Content-Type: multipart/form-data

image: <binary image file>
```

**Query Parameters:**
- `debug=1` - Include debug crops and detailed OCR output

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
        "setCode": "SDK-001",
        "languageHint": "en",
        "artPhash": "853d4a38f1c269bd",
        "engine": "apple_vision",
        "elapsedMs": 959
      },
      "resolved": {
        "name": "Dark Magician",
        "passcode": "46986414",
        "type": "Normal Monster",
        "attack": 2500,
        "defense": 2100,
        "level": 7,
        "attribute": "DARK",
        "race": "Spellcaster",
        "description": "The ultimate wizard in terms of attack and defense.",
        "image_url": "https://..."
      },
      "confidence": 0.98
    }
  ]
}
```

### Card Search

```bash
# By name
GET /api/cards/search?q=Dark+Magician&type=name

# By passcode
GET /api/cards/search?q=46986414&type=passcode

# Partial match (default)
GET /api/cards/search?q=Dark
```

### Random Cards

```bash
GET /api/cards/random/:count
```

Returns up to `count` random cards from YGOPRODeck (max 20).

### Deck Management

```bash
# List all decks
GET /api/decks

# Create a deck
POST /api/decks
Content-Type: application/json

{
  "name": "Dragon Deck",
  "description": "My favorite deck"
}

# Get deck details
GET /api/decks/:id

# Delete a deck
DELETE /api/decks/:id

# Add card to deck
POST /api/decks/:id/cards
Content-Type: application/json

{
  "cardId": 1,
  "quantity": 2
}

# Remove card from deck
DELETE /api/decks/:id/cards/:cardId
```

## Docker

Run with Docker Compose (includes recognizer):

```bash
docker-compose up
```

Or just the backend:

```bash
docker build -t monkey-backend .
docker run -p 3000:3000 \
  -e RECOGNIZER_URL=http://recognizer:5001 \
  monkey-backend
```

## Database

SQLite database with the following tables:

- **cards**: Card metadata (name, passcode, type, stats, image)
- **card_sets**: Card set associations and rarity
- **decks**: Deck lists
- **deck_cards**: Cards in each deck with quantity

## Architecture

```
Image (JPG/PNG)
    ↓
[Monkey Recognizer] (Flask, Python)
    ↓
  OCR Result (name, passcode, set code, art phash)
    ↓
[Monkey Backend] (Node.js, Express)
    ↓
  YGOPRODeck API
    ↓
  SQLite Database
    ↓
  Resolved Card (full metadata)
```

## Development

### Project Structure

```
backend/
├── src/
│   ├── index.js              # Express app setup
│   ├── db.js                 # SQLite database layer
│   ├── recognizer.js         # Recognizer service client
│   ├── ygoprodeck.js         # YGOPRODeck API client
│   └── routes/
│       ├── cards.js          # Card endpoints
│       ├── decks.js          # Deck endpoints
│       └── health.js         # Health check
├── package.json
├── Dockerfile
└── README.md
```

### Testing

```bash
npm test
```

## Contributing

This is part of the Monkey project. See the root `memory.md` for design decisions and architecture notes.

## License

ISC
