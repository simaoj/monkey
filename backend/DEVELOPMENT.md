# Backend Development Guide

## Project Structure

```
backend/
├── src/
│   ├── index.js              # Express app, middleware setup
│   ├── db.js                 # SQLite database layer
│   ├── recognizer.js         # Flask recognizer client
│   ├── ygoprodeck.js         # YGOPRODeck API client
│   └── routes/
│       ├── cards.js          # Card recognition & search
│       ├── decks.js          # Deck CRUD operations
│       └── health.js         # Health check
├── tests/
│   └── (to be added)
├── data/
│   └── cards.db              # SQLite database
├── public/
│   └── (future frontend)
├── Dockerfile
├── package.json
├── .env.example
├── .eslintrc.json
└── README.md
```

## Development Workflow

### 1. Setup

```bash
npm install
cp .env.example .env
npm run dev
```

The server will watch for file changes and restart automatically.

### 2. Database Initialization

The database is auto-initialized on startup. Tables are created if they don't exist.

**To reset the database:**
```bash
rm data/cards.db
npm run dev  # Reinitializes on startup
```

### 3. Code Quality

```bash
# Linting
npm run lint

# Or with auto-fix
npx eslint . --fix
```

No test framework is set up yet. Consider adding Jest or similar.

## Module Architecture

### `db.js` — Database Layer

Provides a promise-based SQLite interface:

```javascript
// Find card by passcode
await db.findCardByPasscode('46986414');

// Save card to database
await db.upsertCard(cardData);

// Deck operations
await db.createDeck('My Deck', 'Description');
await db.addCardToDeck(deckId, cardId, quantity);
```

**Key Methods:**
- `run(sql, params)` — Execute statement (INSERT/UPDATE/DELETE)
- `get(sql, params)` — Fetch single row
- `all(sql, params)` — Fetch all rows
- `findCardByPasscode(passcode)` — Card lookup
- `findCardByName(name)` — Exact name match
- `upsertCard(card)` — Insert or update
- `createDeck(name, description)` — Create deck
- `addCardToDeck(deckId, cardId, quantity)` — Add card to deck

### `recognizer.js` — Recognizer Client

HTTP client for the Flask recognizer service:

```javascript
// Recognize cards from image buffer
const results = await recognizer.readImage(buffer, debug=false);
// Returns: [{ name, nameConfidence, passcode, ... }]

// Get card art hash
const hash = await recognizer.getHash(buffer);
// Returns: { art_phash: "..." }

// Check service health
const health = await recognizer.health();
// Returns: { status, engines: [...] }
```

**Key Methods:**
- `readImage(buffer, debug)` — Send image, get OCR results
- `getHash(buffer)` — Get perceptual hash of card art
- `health()` — Check service status

### `ygoprodeck.js` — YGOPRODeck Client

HTTP client for YGOPRODeck API with local database caching:

```javascript
// Search by exact passcode (most reliable)
const card = await ygoprodeck.searchByPasscode('46986414');

// Search by exact name
const card = await ygoprodeck.searchByName('Dark Magician');

// Fuzzy search (tries passcode → name → partial)
const card = await ygoprodeck.searchFuzzy(name, passcode, setCode);

// Get random cards
const cards = await ygoprodeck.getRandomCards(5);
```

**Caching:** YGOPRODeck API calls are cached in SQLite automatically. Subsequent searches for the same card don't hit the API.

### Routes: `cards.js`

Handles card recognition and search:

```javascript
// POST /api/cards/recognize
// - Accepts multipart image upload
// - Calls Flask recognizer
// - Calls YGOPRODeck to resolve card
// - Returns OCR + resolved data

// GET /api/cards/search
// - Query params: q=..., type=[name|passcode]
// - Checks local database first
// - Falls back to YGOPRODeck API
// - Caches results

// GET /api/cards/random/:count
// - Fetches random cards from YGOPRODeck
```

### Routes: `decks.js`

Handles deck management:

```javascript
// GET /api/decks — List all decks
// POST /api/decks — Create new deck
// GET /api/decks/:id — Get deck with cards
// PATCH /api/decks/:id — Update deck (placeholder)
// DELETE /api/decks/:id — Delete deck

// POST /api/decks/:id/cards — Add card to deck
// DELETE /api/decks/:id/cards/:cardId — Remove card
```

## Adding a New Endpoint

### Example: `GET /api/cards/by-archetype/:archetype`

1. **Add method to `db.js`:**
```javascript
async findCardsByArchetype(archetype, limit = 20) {
  return this.all(
    'SELECT * FROM cards WHERE LOWER(archetype) = LOWER(?) LIMIT ?',
    [archetype, limit]
  );
}
```

2. **Add route to `src/routes/cards.js`:**
```javascript
router.get('/by-archetype/:archetype', async (req, res, next) => {
  try {
    const cards = await db.findCardsByArchetype(req.params.archetype);
    res.json({ success: true, count: cards.length, cards });
  } catch (error) {
    next(error);
  }
});
```

3. **Test it:**
```bash
curl 'http://localhost:3000/api/cards/by-archetype/Dragon'
```

## Error Handling

The app uses Express error middleware:

```javascript
// Routes call next(error)
router.get('/', async (req, res, next) => {
  try {
    // ...
  } catch (error) {
    next(error);  // Passes to error handler
  }
});

// Error handler middleware (in index.js)
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error'
  });
});
```

## Database Migrations

SQLite doesn't have built-in migrations. For now:

1. **New table:** Add CREATE TABLE to `db._createTables()`
2. **Schema change:** Need manual migration script (future: use better-sqlite3 or pg)

**To add a column:**
```javascript
// In db._createTables()
await this.run('ALTER TABLE cards ADD COLUMN rarity TEXT');
```

## Testing Strategy (Future)

Suggested test structure:

```
tests/
├── db.test.js          # Database layer
├── recognizer.test.js  # Recognizer client mocks
├── ygoprodeck.test.js  # YGOPRODeck client mocks
├── routes/
│   ├── cards.test.js
│   └── decks.test.js
└── fixtures/
    └── sample-cards.json
```

**Test framework:** Jest (recommended for Node.js)

## Performance Optimization

### 1. Database Indexing

The SQLite schema already has primary keys. Consider adding:

```javascript
// In db._createTables()
await this.run('CREATE INDEX IF NOT EXISTS idx_cards_name ON cards(name)');
await this.run('CREATE INDEX IF NOT EXISTS idx_deck_cards_deck_id ON deck_cards(deck_id)');
```

### 2. Caching Layer

For frequently accessed data, add Redis:

```bash
npm install redis
```

```javascript
// In ygoprodeck.js
const redis = new Redis();
const cached = await redis.get(`card:${passcode}`);
if (cached) return JSON.parse(cached);
// ... fetch from API ...
await redis.set(`card:${passcode}`, JSON.stringify(card), 'EX', 3600);
```

### 3. Connection Pooling

For PostgreSQL (production), use pg connection pool:

```javascript
const { Pool } = require('pg');
const pool = new Pool({ max: 20 });
```

## Debugging

### Enable Debug Logging

```bash
DEBUG=* npm run dev
```

### Common Issues

**"Cannot reach recognizer"**
- Check RECOGNIZER_URL in .env
- Ensure Flask is running: `cd recognizer && uv run flask run --port 5001`

**"Database locked"**
- SQLite is single-writer; use PostgreSQL for high concurrency
- Or use `better-sqlite3` (synchronous, but faster)

**"Card not found in YGOPRODeck"**
- YGOPRODeck may use different card IDs than OCR passcodes
- Try searching by name instead
- Verify passcode OCR accuracy

## Configuration Files

### `.eslintrc.json`

Enforces code style:
```json
{
  "indent": ["error", 2],
  "quotes": ["error", "single"],
  "semi": ["error", "always"]
}
```

Run with: `npx eslint .`

### `.env`

Required runtime configuration:
```bash
PORT=3000
RECOGNIZER_URL=http://localhost:5001
YGOPRODECK_API=https://db.ygoprodeck.com/api/v7
CORS_ORIGIN=http://localhost:3001
DB_PATH=./data/cards.db
```

## Next Steps for Production

1. **Add authentication** — JWT or OAuth for user accounts
2. **Migrate to PostgreSQL** — Replace SQLite for concurrency
3. **Add caching layer** — Redis for frequently accessed cards
4. **Implement rate limiting** — Prevent abuse of YGOPRODeck API
5. **Add logging** — Winston or Pino for structured logs
6. **Set up monitoring** — Prometheus + Grafana for metrics
7. **Add tests** — Jest test suite for coverage
8. **Containerize** — Kubernetes deployment config
9. **CI/CD** — GitHub Actions for automated testing & deployment
10. **Frontend** — React/Vue app consuming backend API
