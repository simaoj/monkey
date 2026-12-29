import sqlite3 from 'sqlite3';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const databasePath = process.env.DB_PATH || './data/cards.db';
const dbPath = databasePath;

class CardDatabase {
  constructor() {
    this.db = null;
  }

  async init() {
    await fs.mkdir(path.dirname(dbPath), { recursive: true });
    
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(dbPath, (err) => {
        if (err) return reject(err);
        this.db.run('PRAGMA foreign_keys = ON', (err) => {
          if (err) return reject(err);
          this._createTables().then(resolve).catch(reject);
        });
      });
    });
  }

  async _createTables() {
    await Promise.all([
      this.run(`
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          password_hash TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS collection_shares (
          owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          member_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (owner_user_id, member_user_id),
          CHECK (owner_user_id <> member_user_id)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS collection_invites (
          token_hash TEXT PRIMARY KEY,
          owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at INTEGER NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS mcp_tokens (
          token_hash TEXT PRIMARY KEY,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          label TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          revoked_at DATETIME
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS mcp_deck_imports (
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          import_id TEXT NOT NULL,
          payload_hash TEXT NOT NULL,
          deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, import_id)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS cards (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL UNIQUE,
          passcode TEXT UNIQUE NOT NULL,
          set_code TEXT,
          archetype TEXT,
          type TEXT,
          frame_type TEXT,
          attack INTEGER,
          defense INTEGER,
          level INTEGER,
          race TEXT,
          attribute TEXT,
          description TEXT,
          image_url TEXT,
          art_phash TEXT,
          language TEXT DEFAULT 'en',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS card_sets (
          id INTEGER PRIMARY KEY,
          card_id INTEGER NOT NULL,
          set_code TEXT NOT NULL,
          rarity TEXT,
          FOREIGN KEY (card_id) REFERENCES cards(id),
          UNIQUE(card_id, set_code)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS collection_cards (
          card_id INTEGER PRIMARY KEY,
          quantity INTEGER NOT NULL DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS card_printings (
          id INTEGER PRIMARY KEY,
          card_id INTEGER NOT NULL,
          set_code TEXT NOT NULL,
          set_name TEXT,
          rarity TEXT NOT NULL DEFAULT '',
          FOREIGN KEY (card_id) REFERENCES cards(id) ON DELETE CASCADE,
          UNIQUE(card_id, set_code, rarity)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS collection_printings (
          id INTEGER PRIMARY KEY,
          printing_id INTEGER NOT NULL,
          user_id INTEGER,
          quantity INTEGER NOT NULL DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (printing_id) REFERENCES card_printings(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, printing_id)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS decks (
          id INTEGER PRIMARY KEY,
          user_id INTEGER,
          name TEXT NOT NULL,
          description TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS sets (
          id INTEGER PRIMARY KEY,
          user_id INTEGER,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          description TEXT,
          target_count INTEGER NOT NULL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS deck_cards (
          id INTEGER PRIMARY KEY,
          deck_id INTEGER NOT NULL,
          card_id INTEGER NOT NULL,
          quantity INTEGER DEFAULT 1,
          position INTEGER,
          FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE,
          FOREIGN KEY (card_id) REFERENCES cards(id),
          UNIQUE(deck_id, card_id)
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS set_cards (
          id INTEGER PRIMARY KEY,
          set_code TEXT NOT NULL,
          card_id INTEGER NOT NULL,
          quantity INTEGER DEFAULT 1,
          FOREIGN KEY (set_code) REFERENCES sets(code) ON DELETE CASCADE,
          FOREIGN KEY (card_id) REFERENCES cards(id),
          UNIQUE(set_code, card_id)
        )
      `),
    ]);

    const userColumns = await this.all('PRAGMA table_info(users)');
    if (!userColumns.some((col) => col.name === 'display_name')) {
      await this.run('ALTER TABLE users ADD COLUMN display_name TEXT');
    }
    if (!userColumns.some((col) => col.name === 'collection_name')) {
      await this.run('ALTER TABLE users ADD COLUMN collection_name TEXT');
    }

    const deckColumns = await this.all('PRAGMA table_info(decks)');
    if (!deckColumns.some((col) => col.name === 'user_id')) {
      await this.run('ALTER TABLE decks ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
    }
    if (!deckColumns.some((col) => col.name === 'featured_card_id')) {
      await this.run('ALTER TABLE decks ADD COLUMN featured_card_id INTEGER REFERENCES cards(id) ON DELETE SET NULL');
    }

    const setColumns = await this.all('PRAGMA table_info(sets)');
    if (!setColumns.some((col) => col.name === 'user_id')) {
      await this.run('ALTER TABLE sets ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
    }

    const collectionColumns = await this.all('PRAGMA table_info(collection_printings)');
    if (!collectionColumns.some((col) => col.name === 'user_id')) {
      await this.run('PRAGMA foreign_keys = OFF');
      await this.run('ALTER TABLE collection_printings RENAME TO collection_printings_legacy');
      await this.run(`
        CREATE TABLE collection_printings (
          id INTEGER PRIMARY KEY,
          printing_id INTEGER NOT NULL,
          user_id INTEGER,
          quantity INTEGER NOT NULL DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (printing_id) REFERENCES card_printings(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          UNIQUE(user_id, printing_id)
        )
      `);
      await this.run(`
        INSERT INTO collection_printings (printing_id, quantity, created_at, updated_at)
        SELECT printing_id, quantity, created_at, updated_at
        FROM collection_printings_legacy
      `);
      await this.run('DROP TABLE collection_printings_legacy');
      await this.run('PRAGMA foreign_keys = ON');
    }

    await this.run('CREATE INDEX IF NOT EXISTS idx_decks_user_id ON decks(user_id)');
    await this.run('CREATE INDEX IF NOT EXISTS idx_sets_user_id ON sets(user_id)');
    await this.run('CREATE INDEX IF NOT EXISTS idx_collection_printings_user_id ON collection_printings(user_id)');

    await this.run(`
      INSERT OR IGNORE INTO card_printings (card_id, set_code, rarity)
      SELECT c.id, COALESCE(c.set_code, 'UNKNOWN'), ''
      FROM collection_cards cc
      JOIN cards c ON c.id = cc.card_id
    `);
    await this.run(`
      INSERT INTO collection_printings (printing_id, quantity, created_at, updated_at)
      SELECT cp.id, cc.quantity, cc.created_at, cc.updated_at
      FROM collection_cards cc
      JOIN cards c ON c.id = cc.card_id
      JOIN card_printings cp
        ON cp.card_id = c.id
       AND cp.set_code = COALESCE(c.set_code, 'UNKNOWN')
       AND cp.rarity = ''
      WHERE NOT EXISTS (
        SELECT 1 FROM collection_printings col WHERE col.printing_id = cp.id
      )
    `);
  }

  run(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) return reject(err);
        resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  get(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) return reject(err);
        resolve(row);
      });
    });
  }

  all(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) return reject(err);
        resolve(rows || []);
      });
    });
  }

  async findCardByPasscode(passcode) {
    return this.get(
      'SELECT * FROM cards WHERE passcode = ?',
      [passcode]
    );
  }

  async findCardByName(name) {
    return this.get(
      'SELECT * FROM cards WHERE LOWER(name) = LOWER(?)',
      [name]
    );
  }

  async findCardsByPartialName(partial, limit = 10) {
    return this.all(
      'SELECT * FROM cards WHERE LOWER(name) LIKE LOWER(?) ORDER BY name LIMIT ?',
      [`%${partial}%`, limit]
    );
  }

  async upsertCard(card) {
    const {
      id, name, passcode, set_code, archetype, type, frame_type,
      attack, defense, level, race, attribute, description, image_url, language = 'en'
    } = card;

    await this.run(`
      INSERT INTO cards (name, passcode, set_code, archetype, type, frame_type, attack, defense, level, race, attribute, description, image_url, language)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(passcode) DO UPDATE SET
        name = excluded.name,
        set_code = excluded.set_code,
        archetype = excluded.archetype,
        type = excluded.type,
        frame_type = excluded.frame_type,
        attack = excluded.attack,
        defense = excluded.defense,
        level = excluded.level,
        race = excluded.race,
        attribute = excluded.attribute,
        description = excluded.description,
        image_url = excluded.image_url,
        language = excluded.language
    `, [name, passcode, set_code, archetype, type, frame_type, attack, defense, level, race, attribute, description, image_url, language]);

    return this.findCardByPasscode(passcode);
  }

  async createDeck(userId, name, description = '') {
    const result = await this.run(
      'INSERT INTO decks (user_id, name, description) VALUES (?, ?, ?)',
      [userId, name, description]
    );
    return this.getDeck(userId, result.id);
  }

  async updateDeck(userId, deckId, { name, description, featuredCardId } = {}) {
    const updates = [];
    const values = [];
    if (name !== undefined) { updates.push('name = ?'); values.push(name); }
    if (description !== undefined) { updates.push('description = ?'); values.push(description); }
    if (featuredCardId !== undefined) { updates.push('featured_card_id = ?'); values.push(featuredCardId); }
    if (updates.length === 0) return this.getDeck(userId, deckId);
    updates.push('updated_at = CURRENT_TIMESTAMP');
    values.push(deckId, userId);
    const result = await this.run(`UPDATE decks SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, values);
    return result.changes ? this.getDeck(userId, deckId) : null;
  }

  async createSet(userId, code, name, description = '', targetCount = 0) {
    const result = await this.run(`
      INSERT INTO sets (user_id, code, name, description, target_count)
      VALUES (?, ?, ?, ?, ?)
    `, [userId, code, name, description, targetCount]);
    return this.get('SELECT * FROM sets WHERE id = ? AND user_id = ?', [result.id, userId]);
  }

  async updateSet(userId, currentCode, { code, name, description = '', targetCount = 0 }) {
    const existing = await this.get('SELECT * FROM sets WHERE code = ? AND user_id = ?', [currentCode, userId]);
    if (!existing) return null;

    await this.run(`
      UPDATE sets
      SET code = ?, name = ?, description = ?, target_count = ?, updated_at = CURRENT_TIMESTAMP
      WHERE code = ? AND user_id = ?
    `, [code, name, description, targetCount, currentCode, userId]);

    if (code !== currentCode) {
      await this.run('UPDATE cards SET set_code = ? WHERE set_code = ?', [code, currentCode]);
      await this.run('UPDATE card_sets SET set_code = ? WHERE set_code = ?', [code, currentCode]);
    }

    return this.get('SELECT * FROM sets WHERE code = ? AND user_id = ?', [code, userId]);
  }

  async upsertCardPrinting(cardId, { set_code, set_name = null, rarity = '' }) {
    await this.run(`
      INSERT INTO card_printings (card_id, set_code, set_name, rarity)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(card_id, set_code, rarity) DO UPDATE SET
        set_name = COALESCE(excluded.set_name, card_printings.set_name)
    `, [cardId, set_code, set_name, rarity || '']);

    return this.get(`
      SELECT * FROM card_printings
      WHERE card_id = ? AND set_code = ? AND rarity = ?
    `, [cardId, set_code, rarity || '']);
  }

  async getCardPrintings(cardId) {
    return this.all(`
      SELECT cp.id, cp.set_code, cp.set_name, cp.rarity,
             0 AS quantity
      FROM card_printings cp
      WHERE cp.card_id = ?
      ORDER BY cp.set_code, cp.rarity
    `, [cardId]);
  }

  async addCardToCollection(userId, cardId, setCode, rarity = '', quantity = 1) {
    const printing = await this.upsertCardPrinting(cardId, {
      set_code: setCode,
      rarity,
    });

    await this.run(`
      INSERT INTO collection_printings (user_id, printing_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, printing_id) DO UPDATE SET
        quantity = collection_printings.quantity + excluded.quantity,
        updated_at = CURRENT_TIMESTAMP
    `, [userId, printing.id, quantity]);

    return this.get(`
      SELECT cp.id AS printing_id, cp.card_id, cp.set_code, cp.set_name, cp.rarity,
             col.quantity, col.created_at AS collected_at, col.updated_at AS collection_updated_at
      FROM collection_printings col
      JOIN card_printings cp ON cp.id = col.printing_id
      WHERE cp.id = ? AND col.user_id = ?
    `, [printing.id, userId]);
  }

  async getDeck(userId, deckId) {
    const deck = await this.get(`
      SELECT d.*, fc.image_url AS featured_card_image_url, fc.name AS featured_card_name
      FROM decks d
      LEFT JOIN cards fc ON fc.id = d.featured_card_id
      WHERE d.id = ? AND d.user_id = ?
    `, [deckId, userId]);
    if (!deck) return null;

    const cards = await this.all(`
      SELECT c.*, dc.quantity, dc.position
      FROM deck_cards dc
      JOIN cards c ON dc.card_id = c.id
      WHERE dc.deck_id = ?
      ORDER BY dc.position, c.name
    `, [deckId]);

    return { ...deck, cards };
  }

  async addCardToDeck(userId, deckId, cardId, quantity = 1, section = 'main') {
    const ownedDeck = await this.get('SELECT id FROM decks WHERE id = ? AND user_id = ?', [deckId, userId]);
    if (!ownedDeck) return null;
    const positionMap = {
      'main': { min: 0, max: 39 },
      'extra': { min: 40, max: 54 },
      'side': { min: 55, max: 69 }
    };

    const range = positionMap[section] || positionMap.main;
    
    const nextPosition = await this.get(`
      SELECT MAX(position) as maxPos FROM deck_cards 
      WHERE deck_id = ? AND position >= ? AND position <= ?
    `, [deckId, range.min, range.max]);

    const position = (nextPosition?.maxPos ?? range.min - 1) + 1;

    await this.run(`
      INSERT INTO deck_cards (deck_id, card_id, quantity, position)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(deck_id, card_id) DO UPDATE SET
        quantity = quantity + excluded.quantity
    `, [deckId, cardId, quantity, position]);

    return this.getDeck(userId, deckId);
  }

  async removeCardFromDeck(userId, deckId, cardId) {
    const ownedDeck = await this.get('SELECT id FROM decks WHERE id = ? AND user_id = ?', [deckId, userId]);
    if (!ownedDeck) return null;
    await this.run(
      'DELETE FROM deck_cards WHERE deck_id = ? AND card_id = ?',
      [deckId, cardId]
    );
    await this.run(
      'UPDATE decks SET featured_card_id = NULL WHERE id = ? AND featured_card_id = ?',
      [deckId, cardId]
    );
    return this.getDeck(userId, deckId);
  }

  async addCardToSet(userId, setCode, cardId, quantity = 1) {
    const ownedSet = await this.get('SELECT code FROM sets WHERE code = ? AND user_id = ?', [setCode, userId]);
    if (!ownedSet) return null;
    await this.run(`
      INSERT INTO set_cards (set_code, card_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(set_code, card_id) DO UPDATE SET
        quantity = quantity + excluded.quantity
    `, [setCode, cardId, quantity]);
    return this.getSet(userId, setCode);
  }

  async removeCardFromSet(userId, setCode, cardId) {
    const ownedSet = await this.get('SELECT code FROM sets WHERE code = ? AND user_id = ?', [setCode, userId]);
    if (!ownedSet) return null;
    await this.run(
      'DELETE FROM set_cards WHERE set_code = ? AND card_id = ?',
      [setCode, cardId]
    );
    return this.getSet(userId, setCode);
  }

  async listDecks(userId) {
    const decks = await this.all(`
      SELECT d.*, fc.image_url AS featured_card_image_url, fc.name AS featured_card_name
      FROM decks d
      LEFT JOIN cards fc ON fc.id = d.featured_card_id
      WHERE d.user_id = ?
      ORDER BY d.created_at DESC
    `, [userId]);
    if (decks.length === 0) return [];
    const rows = await this.all(`
      SELECT dc.deck_id, c.*, dc.quantity, dc.position
      FROM deck_cards dc
      JOIN cards c ON dc.card_id = c.id
      JOIN decks d ON d.id = dc.deck_id
      WHERE d.user_id = ?
      ORDER BY dc.position, c.name
    `, [userId]);
    const cardsByDeck = new Map();
    for (const row of rows) {
      const { deck_id, ...card } = row;
      if (!cardsByDeck.has(deck_id)) cardsByDeck.set(deck_id, []);
      cardsByDeck.get(deck_id).push(card);
    }
    return decks.map((deck) => ({ ...deck, cards: cardsByDeck.get(deck.id) || [] }));
  }

  async getSet(userId, code) {
    const set = await this.get('SELECT * FROM sets WHERE code = ? AND user_id = ?', [code, userId]);
    if (!set) return { set: null, cards: [] };
    const cards = await this.all(`
      SELECT c.*, sc.quantity FROM set_cards sc
      JOIN cards c ON c.id = sc.card_id
      WHERE sc.set_code = ?
      ORDER BY c.name
    `, [code]);
    return { set, cards };
  }

  close() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) return reject(err);
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

export const db = new CardDatabase();
