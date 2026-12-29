import express from 'express';
import { recognizer } from '../recognizer.js';
import { ygoprodeck } from '../ygoprodeck.js';
import { db } from '../db.js';

const router = express.Router();

// POST /cards/recognize - recognize cards from an image
router.post('/recognize', async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const debug = req.query.debug === '1';

    // Call the recognizer service
    const recognitions = await recognizer.readImage(req.file.buffer, debug);

    // Resolve each recognized card using YGOPRODeck
    const results = await Promise.all(
      recognitions.map(async (recognition) => {
        const card = await ygoprodeck.searchFuzzy(
          recognition.name,
          recognition.passcode,
          recognition.setCode,
          recognition.languageHint || 'en'
        );

        return {
          recognized: recognition,
          resolved: card || null,
          confidence: recognition.nameConfidence,
        };
      })
    );

    res.json({
      success: true,
      count: results.length,
      results,
      debug: debug ? { crops: recognitions[0]?.debugCrops } : undefined,
    });
  } catch (error) {
    next(error);
  }
});

// GET /cards/search - search for a card
router.get('/search', async (req, res, next) => {
  try {
    const { q, type, source } = req.query;

    if (!q) {
      return res.status(400).json({ error: 'Missing query parameter "q"' });
    }

    let results;
    if (source === 'online') {
      results = await ygoprodeck.searchByNameMultiple(q, 20);
    } else if (type === 'passcode') {
      const card = await ygoprodeck.searchByPasscode(q);
      results = card ? [card] : [];
    } else if (type === 'name') {
      const card = await ygoprodeck.searchByName(q);
      results = card ? [card] : [];
    } else {
      // Partial name search
      results = await db.findCardsByPartialName(q, 10);
      if (results.length === 0) {
        const card = await ygoprodeck.searchByName(q);
        results = card ? [card] : [];
      }
    }

    res.json({
      success: true,
      count: results.length,
      results,
    });
  } catch (error) {
    next(error);
  }
});

// GET /cards/:id - get card details
router.get('/:id', async (req, res, next) => {
  try {
    const card = await db.get(
      'SELECT * FROM cards WHERE id = ?',
      [req.params.id]
    );

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const printings = await db.all(
      'SELECT set_code, rarity FROM card_sets WHERE card_id = ? ORDER BY set_code',
      [req.params.id]
    );
    const decks = await db.all(`
      SELECT d.id, d.name, dc.quantity
      FROM deck_cards dc
      JOIN decks d ON d.id = dc.deck_id
      WHERE dc.card_id = ? AND d.user_id = ?
      ORDER BY d.name
    `, [req.params.id, req.collectionOwnerId]);

    res.json({
      success: true,
      card: {
        ...card,
        printings: printings.length ? printings : (card.set_code ? [{ set_code: card.set_code, rarity: null }] : []),
        decks,
      },
    });
  } catch (error) {
    next(error);
  }
});

// GET /cards/random - get random cards
router.get('/random/:count?', async (req, res, next) => {
  try {
    const count = Math.min(parseInt(req.params.count) || 5, 20);
    const cards = await ygoprodeck.getRandomCards(count);

    res.json({
      success: true,
      count: cards.length,
      cards,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
