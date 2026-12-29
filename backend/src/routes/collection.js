import express from 'express';
import { db } from '../db.js';

const router = express.Router();

async function getGroupedCollection(userId) {
  const printingRows = await db.all(`
    SELECT c.*, cp.id AS printing_id, cp.set_code AS edition_set_code,
           cp.set_name, cp.rarity, col.quantity,
           col.created_at AS collected_at, col.updated_at AS collection_updated_at
    FROM collection_printings col
    JOIN card_printings cp ON cp.id = col.printing_id
    JOIN cards c ON c.id = cp.card_id
    WHERE col.user_id = ?
    ORDER BY c.name, cp.set_code, cp.rarity
  `, [userId]);
  const deckRows = await db.all(`
    SELECT c.*, dc.deck_id, d.name AS deck_name, dc.quantity
    FROM deck_cards dc
    JOIN cards c ON c.id = dc.card_id
    JOIN decks d ON d.id = dc.deck_id
    WHERE d.user_id = ?
    ORDER BY c.name
  `, [userId]);
  const setRows = await db.all(`
    SELECT c.*, sc.set_code AS source_set_code, s.name AS source_set_name, sc.quantity
    FROM set_cards sc
    JOIN cards c ON c.id = sc.card_id
    JOIN sets s ON s.code = sc.set_code
    WHERE s.user_id = ?
    ORDER BY c.name
  `, [userId]);

  const grouped = new Map();
  const ensure = (row) => {
    if (!grouped.has(row.id)) {
      grouped.set(row.id, {
        id: row.id,
        name: row.name,
        passcode: row.passcode,
        archetype: row.archetype,
        type: row.type,
        frame_type: row.frame_type,
        attack: row.attack,
        defense: row.defense,
        level: row.level,
        race: row.race,
        attribute: row.attribute,
        description: row.description,
        image_url: row.image_url,
        language: row.language,
        total_quantity: 0,
        editions: [],
        decks: [],
        sets: [],
      });
    }
    return grouped.get(row.id);
  };

  for (const row of printingRows) {
    const card = ensure(row);
    card.total_quantity += row.quantity;
    card.editions.push({
      printing_id: row.printing_id,
      set_code: row.edition_set_code,
      set_name: row.set_name,
      rarity: row.rarity || null,
      quantity: row.quantity,
      collected_at: row.collected_at,
      collection_updated_at: row.collection_updated_at,
    });
  }
  for (const row of deckRows) {
    const card = ensure(row);
    card.total_quantity += row.quantity;
    card.decks.push({ id: row.deck_id, name: row.deck_name, quantity: row.quantity });
  }
  for (const row of setRows) {
    const card = ensure(row);
    card.total_quantity += row.quantity;
    card.sets.push({ set_code: row.source_set_code, name: row.source_set_name || row.source_set_code, quantity: row.quantity });
  }

  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
}

router.get('/', async (req, res, next) => {
  try {
    const cards = await getGroupedCollection(req.collectionOwnerId);
    res.json({ success: true, count: cards.length, cards });
  } catch (error) {
    next(error);
  }
});

router.get('/stats', async (req, res, next) => {
  try {
    const cards = await getGroupedCollection(req.collectionOwnerId);
    const total = cards.reduce((sum, card) => sum + card.total_quantity, 0);
    const typeMap = new Map();
    const attrMap = new Map();
    for (const card of cards) {
      if (card.type) typeMap.set(card.type, (typeMap.get(card.type) || 0) + card.total_quantity);
      if (card.attribute) attrMap.set(card.attribute, (attrMap.get(card.attribute) || 0) + card.total_quantity);
    }
    const byType = [...typeMap.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count);
    const byAttribute = [...attrMap.entries()].map(([attribute, count]) => ({ attribute, count })).sort((a, b) => b.count - a.count);
    res.json({
      success: true,
      stats: { total, byType, byAttribute },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const { q, type, attribute } = req.query;
    let cards = await getGroupedCollection(req.collectionOwnerId);
    if (q) cards = cards.filter((card) => card.name.toLowerCase().includes(String(q).toLowerCase()));
    if (type) cards = cards.filter((card) => card.type === type);
    if (attribute) cards = cards.filter((card) => card.attribute === attribute);
    res.json({ success: true, count: cards.length, cards });
  } catch (error) {
    next(error);
  }
});

router.post('/cards', async (req, res, next) => {
  try {
    const cardId = Number(req.body.cardId);
    const quantity = Number(req.body.quantity ?? 1);
    const setCode = String(req.body.setCode || 'UNKNOWN').trim().toUpperCase();
    const rarity = String(req.body.rarity || '').trim();

    if (!Number.isInteger(cardId) || cardId <= 0) {
      return res.status(400).json({ error: 'A valid cardId is required' });
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return res.status(400).json({ error: 'Quantity must be a positive integer' });
    }

    const card = await db.get('SELECT id FROM cards WHERE id = ?', [cardId]);
    if (!card) return res.status(404).json({ error: 'Card not found' });

    const edition = await db.addCardToCollection(req.collectionOwnerId, cardId, setCode, rarity, quantity);
    res.status(201).json({ success: true, edition });
  } catch (error) {
    next(error);
  }
});

router.patch('/printings/:printingId', async (req, res, next) => {
  try {
    const printingId = Number(req.params.printingId);
    const quantity = Number(req.body.quantity);

    if (!Number.isInteger(printingId) || printingId <= 0) {
      return res.status(400).json({ error: 'Invalid printing ID' });
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      return res.status(400).json({ error: 'Quantity must be a non-negative integer' });
    }

    const printing = await db.get('SELECT * FROM card_printings WHERE id = ?', [printingId]);
    if (!printing) return res.status(404).json({ error: 'Printing not found' });

    if (quantity === 0) {
      await db.run('DELETE FROM collection_printings WHERE printing_id = ? AND user_id = ?', [printingId, req.collectionOwnerId]);
    } else {
      await db.run(
        `INSERT INTO collection_printings (user_id, printing_id, quantity, updated_at)
         VALUES (?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id, printing_id) DO UPDATE SET
           quantity = excluded.quantity,
           updated_at = CURRENT_TIMESTAMP`,
        [req.collectionOwnerId, printingId, quantity]
      );
    }

    const edition = await db.get(
      `SELECT cp.id AS printing_id, cp.card_id, cp.set_code, cp.set_name, cp.rarity,
              COALESCE(col.quantity, 0) AS quantity,
              col.created_at AS collected_at, col.updated_at AS collection_updated_at
       FROM card_printings cp
       LEFT JOIN collection_printings col
         ON col.printing_id = cp.id AND col.user_id = ?
       WHERE cp.id = ?`,
      [req.collectionOwnerId, printingId]
    );

    res.json({ success: true, edition });
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const cards = await getGroupedCollection(req.collectionOwnerId);
    const card = cards.find((item) => item.id === Number(req.params.id));
    if (!card) return res.status(404).json({ error: 'Card not found' });
    res.json({ success: true, card });
  } catch (error) {
    next(error);
  }
});

export default router;
