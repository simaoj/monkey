import express from 'express';
import { db } from '../db.js';

const router = express.Router();

// GET /decks - list all decks
router.get('/', async (req, res, next) => {
  try {
    const decks = await db.listDecks();
    res.json({
      success: true,
      count: decks.length,
      decks,
    });
  } catch (error) {
    next(error);
  }
});

// POST /decks - create a new deck
router.post('/', async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Deck name is required' });
    }

    const deck = await db.createDeck(name, description || '');
    res.status(201).json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// GET /decks/:id - get deck details
router.get('/:id', async (req, res, next) => {
  try {
    const deck = await db.getDeck(req.params.id);

    if (!deck) {
      return res.status(404).json({ error: 'Deck not found' });
    }

    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// PATCH /decks/:id - update deck
router.patch('/:id', async (req, res, next) => {
  try {
    const { name, description } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Deck name is required' });
    }

    const deck = await db.updateDeck(req.params.id, String(name).trim(), String(description || '').trim());
    if (!deck) {
      return res.status(404).json({ error: 'Deck not found' });
    }

    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// DELETE /decks/:id - delete a deck
router.delete('/:id', async (req, res, next) => {
  try {
    await db.run('DELETE FROM decks WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Deck deleted' });
  } catch (error) {
    next(error);
  }
});

// POST /decks/:id/cards - add a card to a deck
router.post('/:id/cards', async (req, res, next) => {
  try {
    const { cardId, quantity = 1, section = 'main' } = req.body;

    if (!cardId) {
      return res.status(400).json({ error: 'Card ID is required' });
    }

    if (!['main', 'extra', 'side'].includes(section)) {
      return res.status(400).json({ error: 'Section must be main, extra, or side' });
    }

    const deck = await db.addCardToDeck(req.params.id, cardId, quantity, section);
    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// DELETE /decks/:id/cards/:cardId - remove a card from a deck
router.delete('/:id/cards/:cardId', async (req, res, next) => {
  try {
    const deck = await db.removeCardFromDeck(req.params.id, req.params.cardId);
    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

export default router;
