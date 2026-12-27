import express from 'express';
import { db } from '../db.js';

const router = express.Router();

const normalizeCode = (value) => String(value || '').trim().toUpperCase();

async function generateSetCode(name) {
  const base = String(name || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20) || 'SET';
  let code = base;
  let suffix = 1;
  while (true) {
    const existing = await db.get('SELECT 1 FROM sets WHERE code = ?', [code]);
    const derived = await db.get('SELECT 1 FROM cards WHERE set_code = ? LIMIT 1', [code]);
    if (!existing && !derived) return code;
    suffix += 1;
    code = `${base}-${suffix}`;
  }
}

async function listSets() {
  const managed = await db.all(`
    SELECT s.id, s.code AS set_code, s.name, s.description, s.target_count,
           COUNT(c.id) AS card_count
    FROM sets s
    LEFT JOIN cards c ON c.set_code = s.code
    GROUP BY s.id
    ORDER BY s.updated_at DESC
  `);
  const derived = await db.all(`
    SELECT NULL AS id, c.set_code, c.set_code AS name, '' AS description,
           COUNT(*) AS target_count, COUNT(*) AS card_count
    FROM cards c
    WHERE c.set_code IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM sets s WHERE s.code = c.set_code)
    GROUP BY c.set_code
    ORDER BY c.set_code DESC
  `);
  return [...managed, ...derived];
}

router.get('/', async (req, res, next) => {
  try {
    const sets = await listSets();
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
    const set = await db.createSet(code, name, description, targetCount);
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

    let set = await db.updateSet(currentCode, { code, name, description, targetCount });
    if (!set) {
      const derived = await db.get('SELECT set_code FROM cards WHERE set_code = ? LIMIT 1', [currentCode]);
      if (!derived) return res.status(404).json({ error: 'Set not found' });
      set = await db.createSet(code, name, description, targetCount);
      if (code !== currentCode) {
        await db.run('UPDATE cards SET set_code = ? WHERE set_code = ?', [code, currentCode]);
        await db.run('UPDATE card_sets SET set_code = ? WHERE set_code = ?', [code, currentCode]);
      }
    }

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
    const set = await db.get('SELECT * FROM sets WHERE code = ?', [code]);
    const cards = await db.all('SELECT * FROM cards WHERE set_code = ? ORDER BY name', [code]);

    if (!set && cards.length === 0) {
      return res.status(404).json({ error: 'Set not found' });
    }

    res.json({ success: true, set, set_code: code, count: cards.length, cards });
  } catch (error) {
    next(error);
  }
});

router.get('/:code/stats', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const stats = await db.get(`
      SELECT COUNT(*) AS total,
        COUNT(CASE WHEN type LIKE '%Monster%' THEN 1 END) AS monsters,
        COUNT(CASE WHEN type LIKE '%Spell%' THEN 1 END) AS spells,
        COUNT(CASE WHEN type LIKE '%Trap%' THEN 1 END) AS traps,
        AVG(CASE WHEN attack IS NOT NULL THEN attack ELSE 0 END) AS avg_attack,
        AVG(CASE WHEN defense IS NOT NULL THEN defense ELSE 0 END) AS avg_defense
      FROM cards WHERE set_code = ?
    `, [code]);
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

    const result = await db.addCardToSet(code, cardId, quantity);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

router.delete('/:code/cards/:cardId', async (req, res, next) => {
  try {
    const code = normalizeCode(req.params.code);
    const cardId = Number(req.params.cardId);

    const result = await db.removeCardFromSet(code, cardId);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
