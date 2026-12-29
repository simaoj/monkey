import crypto from 'node:crypto';
import sqlite3 from 'sqlite3';
import { databasePath, db } from './db.js';
import { ygoprodeck } from './ygoprodeck.js';

const sections = ['main', 'extra', 'side'];

function summary(card) {
  return {
    passcode: String(card.passcode),
    name: card.name,
    type: card.type,
    printings: (card.printings || []).map((item) => ({
      setCode: item.set_code,
      rarity: item.rarity || '',
    })),
  };
}

export async function verifyCards(entries, catalog = ygoprodeck) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > 90) {
    throw new Error('Envie de 1 a 90 cartas para verificação em lote.');
  }
  const results = new Array(entries.length);
  // Limit outbound catalog requests while keeping one MCP call for the entire photo.
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, entries.length) }, async () => {
    while (cursor < entries.length) {
      const index = cursor++;
      const { name, passcode } = entries[index];
      const wanted = String(name || '').trim();
      const code = String(passcode || '').trim().replace(/^0+(?=\d)/, '');
      if (!wanted && !code) throw new Error(`Carta ${index + 1}: informe nome ou código.`);
      const found = code
        ? [await catalog.searchByPasscode(code)].filter(Boolean)
        : await catalog.searchByNameMultiple(wanted, 8);
      const exact = wanted
        ? found.filter((card) => card.name.toLocaleLowerCase() === wanted.toLocaleLowerCase())
        : found;
      results[index] = {
        input: { name: wanted || null, passcode: code || null },
        status: exact.length === 1 ? 'verified' : found.length ? 'review' : 'not_found',
        candidates: (exact.length === 1 ? exact : found).map(summary),
      };
    }
  }));
  return results;
}

function normalizeImport({ name, description = '', importId, cards, confirmed }) {
  if (confirmed !== true) throw new Error('Confirme com o usuário a lista inteira antes de cadastrar.');
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) throw new Error('Nome de deck inválido.');
  if (typeof description !== 'string' || description.length > 1000) throw new Error('Descrição inválida.');
  if (typeof importId !== 'string' || !/^[0-9a-f-]{36}$/i.test(importId)) throw new Error('importId deve ser um UUID.');
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > 90) throw new Error('Informe de 1 a 90 cartas.');

  const grouped = new Map();
  const codeSections = new Map();
  const totals = { main: 0, extra: 0, side: 0 };
  for (const item of cards) {
    const suppliedCode = String(item.passcode || '').trim();
    const passcode = suppliedCode.replace(/^0+(?=\d)/, '');
    const section = item.section;
    const quantity = item.quantity;
    const setCode = String(item.setCode || '').trim().toUpperCase();
    const rarity = String(item.rarity || '').trim();
    if (!/^\d{1,10}$/.test(passcode)) throw new Error(`Código de carta inválido: ${suppliedCode}`);
    if (!sections.includes(section)) throw new Error(`Seção inválida para ${passcode}.`);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 3) throw new Error(`Quantidade inválida para ${passcode}.`);
    if (!/^[A-Z0-9-]{2,30}$/.test(setCode)) throw new Error(`Edição inválida para ${passcode}; use UNKNOWN apenas com aprovação explícita.`);
    if (rarity.length > 80) throw new Error(`Raridade inválida para ${passcode}.`);
    if (codeSections.has(passcode) && codeSections.get(passcode) !== section) {
      throw new Error(`A carta ${passcode} não pode estar em duas seções neste modelo de deck.`);
    }
    codeSections.set(passcode, section);
    totals[section] += quantity;
    const key = JSON.stringify([passcode, section, setCode, rarity]);
    const previous = grouped.get(key);
    grouped.set(key, { passcode, section, setCode, rarity, quantity: quantity + (previous?.quantity || 0) });
  }
  if (totals.main > 60 || totals.extra > 15 || totals.side > 15) {
    throw new Error('Deck excede o limite de 60 main, 15 extra ou 15 side.');
  }
  const groupedCards = [...grouped.values()];
  if (groupedCards.some((item) => item.quantity > 3) ||
      [...codeSections.keys()].some((code) => groupedCards.filter((item) => item.passcode === code).reduce((sum, item) => sum + item.quantity, 0) > 3)) {
    throw new Error('Uma carta não pode ter mais de três cópias no deck.');
  }
  return { name: name.trim(), description: description.trim(), importId, cards: groupedCards };
}

export async function registerDeck(userId, input, database = db, catalog = ygoprodeck) {
  const payload = normalizeImport(input);
  const payloadHash = crypto.createHash('sha256').update(JSON.stringify({
    name: payload.name, description: payload.description,
    cards: [...payload.cards].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  })).digest('hex');
  const prior = await database.get(
    'SELECT deck_id, payload_hash FROM mcp_deck_imports WHERE user_id = ? AND import_id = ?',
    [userId, payload.importId]
  );
  if (prior) {
    if (prior.payload_hash !== payloadHash) throw new Error('importId já usado para outro deck.');
    return { deck: await database.getDeck(userId, prior.deck_id), replayed: true };
  }

  // Validate every passcode before any user-owned data is written.
  const found = new Map();
  for (const code of new Set(payload.cards.map((card) => card.passcode))) {
    const card = await database.findCardByPasscode(code) || await catalog.searchByPasscode(code);
    if (!card || String(card.passcode) !== code) throw new Error(`Carta ${code} não encontrada; nada foi cadastrado.`);
    found.set(code, card);
  }

  // A dedicated SQLite connection isolates this transaction from concurrent
  // browser requests using the application's shared database connection.
  const connection = await new Promise((resolve, reject) => {
    const handle = new sqlite3.Database(databasePath, (error) => error ? reject(error) : resolve(handle));
  });
  const run = (sql, params = []) => new Promise((resolve, reject) =>
    connection.run(sql, params, function (error) {
      if (error) reject(error);
      else resolve({ id: this.lastID, changes: this.changes });
    })
  );
  const get = (sql, params = []) => new Promise((resolve, reject) =>
    connection.get(sql, params, (error, row) => error ? reject(error) : resolve(row))
  );
  let started = false;
  let deckId;
  let replayed = false;
  try {
    await run('PRAGMA foreign_keys = ON');
    await run('PRAGMA busy_timeout = 5000');
    await run('BEGIN IMMEDIATE');
    started = true;
    const repeated = await get(
      'SELECT deck_id, payload_hash FROM mcp_deck_imports WHERE user_id = ? AND import_id = ?',
      [userId, payload.importId]
    );
    if (repeated) {
      if (repeated.payload_hash !== payloadHash) throw new Error('importId já usado para outro deck.');
      deckId = repeated.deck_id;
      replayed = true;
    } else {
      deckId = (await run('INSERT INTO decks (user_id, name, description) VALUES (?, ?, ?)',
        [userId, payload.name, payload.description])).id;
      const ranges = { main: [0, 39], extra: [40, 54], side: [55, 69] };
      for (const entry of payload.cards) {
        const cardId = found.get(entry.passcode).id;
        const [min, max] = ranges[entry.section];
        const row = await get(
          'SELECT MAX(position) AS max_pos FROM deck_cards WHERE deck_id = ? AND position BETWEEN ? AND ?',
          [deckId, min, max]
        );
        const position = (row.max_pos ?? min - 1) + 1;
        await run(`
          INSERT INTO deck_cards (deck_id, card_id, quantity, position)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(deck_id, card_id) DO UPDATE SET quantity = deck_cards.quantity + excluded.quantity
        `, [deckId, cardId, entry.quantity, position]);
        await run(`
          INSERT INTO card_printings (card_id, set_code, rarity)
          VALUES (?, ?, ?)
          ON CONFLICT(card_id, set_code, rarity) DO NOTHING
        `, [cardId, entry.setCode, entry.rarity]);
        const printing = await get(
          'SELECT id FROM card_printings WHERE card_id = ? AND set_code = ? AND rarity = ?',
          [cardId, entry.setCode, entry.rarity]
        );
        await run(`
          INSERT INTO collection_printings (user_id, printing_id, quantity)
          VALUES (?, ?, ?)
          ON CONFLICT(user_id, printing_id) DO UPDATE SET
            quantity = collection_printings.quantity + excluded.quantity,
            updated_at = CURRENT_TIMESTAMP
        `, [userId, printing.id, entry.quantity]);
      }
      await run(
        'INSERT INTO mcp_deck_imports (user_id, import_id, payload_hash, deck_id) VALUES (?, ?, ?, ?)',
        [userId, payload.importId, payloadHash, deckId]
      );
    }
    await run('COMMIT');
    started = false;
  } catch (error) {
    if (started) await run('ROLLBACK');
    throw error;
  } finally {
    await new Promise((resolve, reject) => connection.close((error) => error ? reject(error) : resolve()));
  }
  return { deck: await database.getDeck(userId, deckId), replayed };
}
