import sqlite3 from 'sqlite3';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || './data/cards.db';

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
          printing_id INTEGER PRIMARY KEY,
          quantity INTEGER NOT NULL DEFAULT 1,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (printing_id) REFERENCES card_printings(id) ON DELETE CASCADE
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS decks (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `),
      this.run(`
        CREATE TABLE IF NOT EXISTS sets (
          id INTEGER PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          description TEXT,
          target_count INTEGER NOT NULL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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

    await this.run(`
      INSERT OR IGNORE INTO card_printings (card_id, set_code, rarity)
      SELECT c.id, COALESCE(c.set_code, 'UNKNOWN'), ''
      FROM collection_cards cc
      JOIN cards c ON c.id = cc.card_id
    `);
    await this.run(`
      INSERT OR IGNORE INTO collection_printings (printing_id, quantity, created_at, updated_at)
      SELECT cp.id, cc.quantity, cc.created_at, cc.updated_at
      FROM collection_cards cc
      JOIN cards c ON c.id = cc.card_id
      JOIN card_printings cp
        ON cp.card_id = c.id
       AND cp.set_code = COALESCE(c.set_code, 'UNKNOWN')
       AND cp.rarity = ''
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

  async createDeck(name, description = '') {
    const result = await this.run(
      'INSERT INTO decks (name, description) VALUES (?, ?)',
      [name, description]
    );
    return this.getDeck(result.id);
  }

  async updateDeck(deckId, name, description = '') {
    const result = await this.run(`
      UPDATE decks
      SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [name, description, deckId]);
    return result.changes ? this.getDeck(deckId) : null;
  }

  async createSet(code, name, description = '', targetCount = 0) {
    const result = await this.run(`
      INSERT INTO sets (code, name, description, target_count)
      VALUES (?, ?, ?, ?)
    `, [code, name, description, targetCount]);
    return this.get('SELECT * FROM sets WHERE id = ?', [result.id]);
  }

  async updateSet(currentCode, { code, name, description = '', targetCount = 0 }) {
    const existing = await this.get('SELECT * FROM sets WHERE code = ?', [currentCode]);
    if (!existing) return null;

    await this.run(`
      UPDATE sets
      SET code = ?, name = ?, description = ?, target_count = ?, updated_at = CURRENT_TIMESTAMP
      WHERE code = ?
    `, [code, name, description, targetCount, currentCode]);

    if (code !== currentCode) {
      await this.run('UPDATE cards SET set_code = ? WHERE set_code = ?', [code, currentCode]);
      await this.run('UPDATE card_sets SET set_code = ? WHERE set_code = ?', [code, currentCode]);
    }

    return this.get('SELECT * FROM sets WHERE code = ?', [code]);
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
             COALESCE(col.quantity, 0) AS quantity
      FROM card_printings cp
      LEFT JOIN collection_printings col ON col.printing_id = cp.id
      WHERE cp.card_id = ?
      ORDER BY cp.set_code, cp.rarity
    `, [cardId]);
  }

  async addCardToCollection(cardId, setCode, rarity = '', quantity = 1) {
    const printing = await this.upsertCardPrinting(cardId, {
      set_code: setCode,
      rarity,
    });

    await this.run(`
      INSERT INTO collection_printings (printing_id, quantity)
      VALUES (?, ?)
      ON CONFLICT(printing_id) DO UPDATE SET
        quantity = collection_printings.quantity + excluded.quantity,
        updated_at = CURRENT_TIMESTAMP
    `, [printing.id, quantity]);

    return this.get(`
      SELECT cp.id AS printing_id, cp.card_id, cp.set_code, cp.set_name, cp.rarity,
             col.quantity, col.created_at AS collected_at, col.updated_at AS collection_updated_at
      FROM collection_printings col
      JOIN card_printings cp ON cp.id = col.printing_id
      WHERE cp.id = ?
    `, [printing.id]);
  }

  async getDeck(deckId) {
    const deck = await this.get(
      'SELECT * FROM decks WHERE id = ?',
      [deckId]
    );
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

  async addCardToDeck(deckId, cardId, quantity = 1, section = 'main') {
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

    return this.getDeck(deckId);
  }

  async removeCardFromDeck(deckId, cardId) {
    await this.run(
      'DELETE FROM deck_cards WHERE deck_id = ? AND card_id = ?',
      [deckId, cardId]
    );
    return this.getDeck(deckId);
  }

  async addCardToSet(setCode, cardId, quantity = 1) {
    await this.run(`
      INSERT INTO set_cards (set_code, card_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(set_code, card_id) DO UPDATE SET
        quantity = quantity + excluded.quantity
    `, [setCode, cardId, quantity]);
    return this.getSet(setCode);
  }

  async removeCardFromSet(setCode, cardId) {
    await this.run(
      'DELETE FROM set_cards WHERE set_code = ? AND card_id = ?',
      [setCode, cardId]
    );
    return this.getSet(setCode);
  }

  async listDecks() {
    const decks = await this.all('SELECT * FROM decks ORDER BY created_at DESC');
    if (decks.length === 0) return [];
    const rows = await this.all(`
      SELECT dc.deck_id, c.*, dc.quantity, dc.position
      FROM deck_cards dc
      JOIN cards c ON dc.card_id = c.id
      ORDER BY dc.position, c.name
    `);
    const cardsByDeck = new Map();
    for (const row of rows) {
      const { deck_id, ...card } = row;
      if (!cardsByDeck.has(deck_id)) cardsByDeck.set(deck_id, []);
      cardsByDeck.get(deck_id).push(card);
    }
    return decks.map((deck) => ({ ...deck, cards: cardsByDeck.get(deck.id) || [] }));
  }

  async getSet(code) {
    const set = await this.get('SELECT * FROM sets WHERE code = ?', [code]);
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
