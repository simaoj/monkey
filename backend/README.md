# Monkey Backend

Yu-Gi-Oh! deck manager backend with YGOPRODeck integration and OCR-based card recognition.

## Features

- **Card Recognition**: Upload images of physical Yu-Gi-Oh cards and automatically identify them
- **YGOPRODeck Integration**: Resolve card identities against the official YGOPRODeck database
- **Deck Management**: Create, manage, and organize deck lists
- **AI Recommendations**: Analyze a deck and recommend archetype cards using OpenRouter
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
CARD_LANGUAGE=pt

# Required for signup/signin sessions
AUTH_SECRET=replace_with_a_random_secret_of_at_least_32_characters
# Set to false to disable new accounts without blocking existing users
SIGNUP_ENABLED=true

# Required for AI deck recommendations
OPENROUTER_API_KEY=your_openrouter_key
OPENROUTER_MODEL=openrouter/auto
OPENROUTER_REFERER=http://localhost:3001
```

### Running Locally

```bash
# Development with auto-reload
npm run dev

# Production
npm start
```

The backend will be available at `http://localhost:3000`.

On the first signup after upgrading, existing decks, sets and collection
entries without an owner are assigned to that first user.
To stop new registrations, set `SIGNUP_ENABLED=false` in the backend `.env`
and restart the backend. Existing users can still sign in; the signup tab
is hidden and the signup endpoint responds with HTTP 403.

## API Endpoints

### Authentication

```bash
# Create an account and start an HTTP-only cookie session
POST /api/auth/signup
{
  "name": "Player",
  "email": "player@example.com",
  "password": "at-least-8-characters"
}

# Sign in
POST /api/auth/signin
{
  "email": "player@example.com",
  "password": "at-least-8-characters"
}

# Current user
GET /api/auth/me

# End the session
POST /api/auth/signout
```

All `/api/cards`, `/api/decks`, `/api/sets` and `/api/collection` endpoints
require the HTTP-only session cookie.

### Shared collections

Your existing collection (cards, decks and sets) can be shared with another
registered user. The owner generates a single-use invitation link in
**Compartilhar coleção**. The link expires after 7 days. After signing in and
accepting it, the invited user can select the owner's collection and edit its
contents. Their own collection remains separate. Only the owner can invite
and remove members. Removing a member immediately revokes access.

The frontend sends `X-Collection-Owner: <owner user ID>` when a shared
collection is selected. The backend verifies membership on every request;
omitting the header accesses the authenticated user's own collection.
The owner can rename their collection in **Compartilhar coleção** without
changing their account name; invited members see the updated collection name.
In **Meu perfil**, each person can separately choose a display name used in
the sidebar and as a member/owner of shared collections. Existing names
beginning with "Endereço pessoal de" are displayed without that prefix unless
the person sets a preferred display name.

```bash
GET    /api/sharing/collections
PATCH  /api/sharing/collections/mine  # { "name": "New collection name" }
GET    /api/sharing/members
DELETE /api/sharing/members/:id
POST   /api/sharing/invites
GET    /api/sharing/invites/:token
POST   /api/sharing/invites/:token/accept
```

```bash
PATCH /api/auth/me  # { "displayName": "José" }; empty string restores the default
```

An invited person needs an existing account. If `SIGNUP_ENABLED=false`, an
administrator must allow account creation before a new person can accept.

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

# Analyze a deck and recommend cards from its dominant archetype
POST /api/decks/:id/recommendations

# Optional: override automatic archetype detection
{
  "archetype": "Blue-Eyes"
}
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
