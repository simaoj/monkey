import express from 'express';
import { db } from '../db.js';

const router = express.Router();

const normalizeCode = (value) => String(value || '').trim().toUpperCase();

async function generateSetCode(name) {
  const base = String(name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20) || 'SET';
  for (let suffix = 1; suffix <= 10000; suffix += 1) {
    const code = suffix === 1 ? base : `${base}-${suffix}`;
    const existing = await db.get('SELECT 1 FROM sets WHERE code = ?', [code]);
    const derived = await db.get('SELECT 1 FROM cards WHERE set_code = ? LIMIT 1', [code]);
    if (!existing && !derived) return code;
  }
  throw new Error('Não foi possível gerar um código único para o set.');
}

async function listSets(userId) {
  const managed = await db.all(`
    SELECT s.id, s.code AS set_code, s.name, s.description, s.target_count,
           (
             SELECT COUNT(*) FROM (
               SELECT id FROM cards WHERE set_code = s.code
               UNION
               SELECT card_id AS id FROM set_cards WHERE set_code = s.code
             )
           ) AS card_count
     FROM sets s
     WHERE s.user_id = ?
     ORDER BY s.updated_at DESC
  `, [userId]);
  const all = managed;
  if (all.length === 0) return all;

  const codes = all.map((s) => s.set_code);
  const placeholders = codes.map(() => '?').join(',');
  const previews = await db.all(`
    SELECT c.id, c.name, c.image_url, sc.set_code AS preview_set_code
    FROM (
      SELECT card_id, set_code FROM set_cards WHERE set_code IN (${placeholders})
      UNION
      SELECT id AS card_id, set_code FROM cards WHERE set_code IN (${placeholders})
    ) sc
    JOIN cards c ON c.id = sc.card_id
    ORDER BY c.name
  `, [...codes, ...codes]);

  const byCode = new Map();
  for (const row of previews) {
    const list = byCode.get(row.preview_set_code) || [];
    if (list.length < 4) list.push({ id: row.id, name: row.name, image_url: row.image_url });
    byCode.set(row.preview_set_code, list);
  }
  return all.map((s) => ({ ...s, preview_cards: byCode.get(s.set_code) || [] }));
}

router.get('/', async (req, res, next) => {
  try {
    const sets = await listSets(req.collectionOwnerId);
    res.json({ success: true, count: sets.length, sets });
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const targetCount = Number(req.body.targetCount ?? 0);

    if (!name) {
      return res.status(400).json({ error: 'Set name is required' });
    }
    if (!Number.isInteger(targetCount) || targetCount < 0) {
      return res.status(400).json({ error: 'Target count must be a non-negative integer' });
    }

    const code = await generateSetCode(name);
    const set = await db.createSet(req.collectionOwnerId, code, name, description, targetCount);
    res.status(201).json({ success: true, set: { ...set, set_code: set.code, card_count: 0 } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:code', async (req, res, next) => {
  try {
    const currentCode = normalizeCode(req.params.code);
    const code = req.body.code ? normalizeCode(req.body.code) : currentCode;
    const name = String(req.body.name || '').trim();
    const description = String(req.body.description || '').trim();
    const targetCount = Number(req.body.targetCount ?? 0);

    if (!name) {
      return res.status(400).json({ error: 'Set name is required' });
    }
    if (!Number.isInteger(targetCount) || targetCount < 0) {
      return res.status(400).json({ error: 'Target count must be a non-negative integer' });
    }

    const set = await db.updateSet(req.collectionOwnerId, currentCode, { code, name, description, targetCount });
    if (!set) return res.status(404).json({ error: 'Set not found' });

    const count = await db.get('SELECT COUNT(*) AS count FROM cards WHERE set_code = ?', [code]);
    res.json({ success: true, set: { ...set, set_code: set.code, card_count: count.count } });
  } catch (error) {
    if (error.message?.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'A set with this code already exists' });
    }
    next(error);
  }
});

router.get('/:code', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const set = await db.get('SELECT * FROM sets WHERE code = ? AND user_id = ?', [code, req.collectionOwnerId]);
    if (!set) return res.status(404).json({ error: 'Set not found' });
    const cards = await db.all(`
      SELECT c.*, COALESCE(sc.quantity, 1) AS quantity
      FROM cards c
      LEFT JOIN set_cards sc ON sc.card_id = c.id AND sc.set_code = ?
      WHERE c.set_code = ? OR sc.card_id IS NOT NULL
      ORDER BY c.name
    `, [code, code]);

    res.json({ success: true, set, set_code: code, count: cards.length, cards });
  } catch (error) {
    next(error);
  }
});

router.get('/:code/stats', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const ownedSet = await db.get('SELECT code FROM sets WHERE code = ? AND user_id = ?', [code, req.collectionOwnerId]);
    if (!ownedSet) return res.status(404).json({ error: 'Set not found' });
    const stats = await db.get(`
      SELECT COUNT(*) AS total,
        COUNT(CASE WHEN type LIKE '%Monster%' THEN 1 END) AS monsters,
        COUNT(CASE WHEN type LIKE '%Spell%' THEN 1 END) AS spells,
        COUNT(CASE WHEN type LIKE '%Trap%' THEN 1 END) AS traps,
        AVG(CASE WHEN attack IS NOT NULL THEN attack ELSE 0 END) AS avg_attack,
        AVG(CASE WHEN defense IS NOT NULL THEN defense ELSE 0 END) AS avg_defense
      FROM cards c
      WHERE c.set_code = ?
         OR c.id IN (SELECT card_id FROM set_cards WHERE set_code = ?)
    `, [code, code]);
    res.json({ success: true, set_code: code, stats });
  } catch (error) {
    next(error);
  }
});

router.post('/:code/cards', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const { cardId, quantity = 1 } = req.body;

    if (!cardId) {
      return res.status(400).json({ error: 'Card ID is required' });
    }

    const result = await db.addCardToSet(req.collectionOwnerId, code, cardId, quantity);
    if (!result) return res.status(404).json({ error: 'Set not found' });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

router.delete('/:code/cards/:cardId', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const cardId = Number(req.params.cardId);

    const result = await db.removeCardFromSet(req.collectionOwnerId, code, cardId);
    if (!result) return res.status(404).json({ error: 'Set not found' });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
