import express from 'express';
import { db } from '../db.js';
import { ygoprodeck } from '../ygoprodeck.js';
import { chatJson } from '../llm.js';

const router = express.Router();

// GET /decks - list all decks
router.get('/', async (req, res, next) => {
  try {
    const decks = await db.listDecks(req.collectionOwnerId);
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

    const deck = await db.createDeck(req.collectionOwnerId, name, description || '');
    res.status(201).json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// GET /decks/:id - get deck details
router.get('/:id', async (req, res, next) => {
  try {
    const deck = await db.getDeck(req.collectionOwnerId, req.params.id);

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
    const { name, description, featuredCardId } = req.body;
    const updates = {};

    if (name !== undefined) {
      if (!String(name).trim()) {
        return res.status(400).json({ error: 'Deck name is required' });
      }
      updates.name = String(name).trim();
    }
    if (description !== undefined) updates.description = String(description || '').trim();
    if (featuredCardId !== undefined) {
      updates.featuredCardId = featuredCardId === null ? null : Number(featuredCardId);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const deck = await db.updateDeck(req.collectionOwnerId, req.params.id, updates);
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
    const result = await db.run('DELETE FROM decks WHERE id = ? AND user_id = ?', [req.params.id, req.collectionOwnerId]);
    if (!result.changes) return res.status(404).json({ error: 'Deck not found' });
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

    const deck = await db.addCardToDeck(req.collectionOwnerId, req.params.id, cardId, quantity, section);
    if (!deck) return res.status(404).json({ error: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

// POST /decks/:id/recommendations - LLM-based deck recommendations
router.post('/:id/recommendations', async (req, res, next) => {
  try {
    const deck = await db.getDeck(req.collectionOwnerId, req.params.id);
    if (!deck) return res.status(404).json({ error: 'Deck not found' });
    if (!deck.cards?.length) {
      return res.status(400).json({ error: 'Deck está vazio. Adicione cartas antes de pedir recomendações.' });
    }

    const archetypeCounts = new Map();
    for (const card of deck.cards) {
      if (!card.archetype) continue;
      archetypeCounts.set(card.archetype, (archetypeCounts.get(card.archetype) || 0) + (card.quantity || 1));
    }
    const sortedArchetypes = Array.from(archetypeCounts.entries()).sort((a, b) => b[1] - a[1]);
    const detectedArchetype = sortedArchetypes[0]?.[0] || null;
    const overrideArchetype = String(req.body?.archetype || '').trim();
    const dominantArchetype = overrideArchetype || detectedArchetype;

    if (!dominantArchetype) {
      return res.status(400).json({
        error: 'Nenhum arquétipo identificado neste deck. Informe um arquétipo manualmente para gerar recomendações.',
      });
    }

    const archetypePool = await ygoprodeck.getArchetypeCards(dominantArchetype);
    const deckPasscodes = new Set(deck.cards.map((c) => String(c.passcode)));
    const candidates = archetypePool.filter((c) => !deckPasscodes.has(String(c.passcode)));
    if (candidates.length === 0) {
      return res.status(400).json({
        error: `Nenhuma carta adicional encontrada para o arquétipo "${dominantArchetype}".`,
      });
    }

    const deckSummary = deck.cards.map((c) => ({
      name: c.name,
      type: c.type,
      race: c.race,
      attribute: c.attribute,
      atk: c.attack,
      def: c.defense,
      level: c.level,
      quantity: c.quantity,
      archetype: c.archetype,
    }));

    const candidatePreview = candidates.slice(0, 60).map((c) => ({
      passcode: c.passcode,
      name: c.name,
      type: c.type,
      race: c.race,
      attribute: c.attribute,
      atk: c.attack,
      def: c.defense,
      level: c.level,
      description: (c.description || '').slice(0, 320),
    }));

    const system = `Você é um especialista em Yu-Gi-Oh! competitivo e casual. Analisa decks e sugere melhorias, sempre em português brasileiro.
Responda SEMPRE em JSON válido com a estrutura:
{
  "archetype": string,
  "analysis": string (2-4 parágrafos curtos),
  "strengths": string[] (3-5 itens),
  "weaknesses": string[] (3-5 itens),
  "recommendations": [
    { "name": string, "reason": string, "suggestedCount": number (1 a 3), "role": "monstro"|"magia"|"armadilha"|"extra deck"|"side" }
  ] (5 a 10 itens, só nomes exatos do pool fornecido)
}`;

    const user = `Arquétipo dominante do deck: ${dominantArchetype}

Deck atual (${deck.name}):
${JSON.stringify(deckSummary, null, 2)}

Pool de cartas do arquétipo que NÃO estão no deck (escolha somente nomes desta lista nas recomendações):
${JSON.stringify(candidatePreview, null, 2)}

Gere a análise e recomendações.`;

    const llmResult = await chatJson({ system, user });

    const candidateByName = new Map(candidates.map((c) => [c.name.toLowerCase(), c]));
    const recommendations = Array.isArray(llmResult.recommendations) ? llmResult.recommendations : [];
    const enriched = [];
    for (const rec of recommendations) {
      const matched = candidateByName.get(String(rec.name || '').toLowerCase());
      if (!matched) continue;
      const stored = await ygoprodeck.searchByPasscode(matched.passcode);
      if (!stored) continue;
      enriched.push({
        card: stored,
        reason: String(rec.reason || ''),
        suggestedCount: Math.min(3, Math.max(1, Number(rec.suggestedCount) || 1)),
        role: String(rec.role || ''),
      });
    }

    res.json({
      success: true,
      archetype: llmResult.archetype || dominantArchetype,
      detectedArchetype,
      analysis: String(llmResult.analysis || ''),
      strengths: Array.isArray(llmResult.strengths) ? llmResult.strengths.map(String) : [],
      weaknesses: Array.isArray(llmResult.weaknesses) ? llmResult.weaknesses.map(String) : [],
      recommendations: enriched,
      poolSize: candidates.length,
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /decks/:id/cards/:cardId - remove a card from a deck
router.delete('/:id/cards/:cardId', async (req, res, next) => {
  try {
    const deck = await db.removeCardFromDeck(req.collectionOwnerId, req.params.id, req.params.cardId);
    if (!deck) return res.status(404).json({ error: 'Deck not found' });
    res.json({ success: true, deck });
  } catch (error) {
    next(error);
  }
});

export default router;
