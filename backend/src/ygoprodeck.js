import fetch from 'node-fetch';
import { db } from './db.js';
import { imageManager } from './imageManager.js';

const API_BASE = process.env.YGOPROPRODECK_API || 'https://db.ygoprodeck.com/api/v7';
const PRIMARY_LANGUAGE = process.env.CARD_LANGUAGE || 'pt';

async function fetchCardinfo(params, language) {
  const query = language && language !== 'en' ? `${params}&language=${encodeURIComponent(language)}` : params;
  const response = await fetch(`${API_BASE}/cardinfo.php?${query}`, { timeout: 10000 });
  if (!response.ok) {
    if (response.status === 404) return [];
    throw new Error(`YGOPRODeck API error: ${response.status}`);
  }
  const data = await response.json();
  return data.data || [];
}

const STOPWORDS = new Set(['the', 'of', 'and', 'a', 'an', 'de', 'da', 'do', 'das', 'dos', 'das', 'o', 'os', 'as', 'um', 'uma', 'e']);

function buildSearchTerms(rawName) {
  const name = String(rawName || '').trim();
  if (!name) return [];
  const terms = [name];
  const words = name.split(/\s+/).filter(Boolean);
  for (let start = 1; start < words.length; start += 1) {
    const slice = words.slice(start).join(' ');
    if (slice.length >= 4) terms.push(slice);
  }
  const content = words
    .filter((w) => !STOPWORDS.has(w.toLowerCase()) && w.length >= 5)
    .sort((a, b) => b.length - a.length);
  for (const word of content) terms.push(word);
  return Array.from(new Set(terms.map((t) => t.trim())));
}

function tokenize(value) {
  return String(value || '').toLowerCase().split(/[^a-z0-9àáâãäéêëíïóôõöúüç]+/i).filter((w) => w && !STOPWORDS.has(w));
}

function pickBestMatch(results, originalName) {
  if (results.length === 1) return results[0];
  const wanted = new Set(tokenize(originalName));
  if (wanted.size === 0) return results[0];
  let bestScore = -1;
  let best = results[0];
  for (const candidate of results) {
    const candidateTokens = new Set(tokenize(candidate.name));
    let score = 0;
    for (const token of candidateTokens) if (wanted.has(token)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}

async function fetchCardinfoMultilingual(params) {
  const languages = PRIMARY_LANGUAGE !== 'en' ? [PRIMARY_LANGUAGE, 'en'] : ['en'];
  for (const language of languages) {
    try {
      const results = await fetchCardinfo(params, language);
      if (results.length > 0) return { results, language };
    } catch (error) {
      console.error(`YGOPRODeck ${language} query failed:`, error.message);
    }
  }
  return { results: [], language: PRIMARY_LANGUAGE };
}

class YGOProDeckService {
  async searchByPasscode(passcode) {
    const normalizedPasscode = String(passcode || '').replace(/\D/g, '');
    if (!normalizedPasscode) return null;

    const cached = await db.findCardByPasscode(normalizedPasscode);
    if (cached) {
      const localImageUrl = await imageManager.getLocalImageUrl(normalizedPasscode, cached.language || 'en');
      if (localImageUrl && cached.image_url !== localImageUrl) {
        await db.upsertCard({ ...cached, image_url: localImageUrl });
      }
      const printings = await db.getCardPrintings(cached.id);
      if (printings.length) return { ...cached, image_url: localImageUrl || cached.image_url, printings };
    }

    const { results, language } = await fetchCardinfoMultilingual(`id=${encodeURIComponent(normalizedPasscode)}`);
    if (results.length === 0) return null;
    const card = await this._normalizeCard(results[0], language);
    return await this._storeCard(card);
  }

  async searchByName(name) {
    const cached = await db.findCardByName(name);
    if (cached) {
      const printings = await db.getCardPrintings(cached.id);
      if (printings.length) return { ...cached, printings };
    }

    for (const term of buildSearchTerms(name)) {
      const { results, language } = await fetchCardinfoMultilingual(`fname=${encodeURIComponent(term)}`);
      if (results.length === 0) continue;
      const result = pickBestMatch(results, name);
      const card = await this._normalizeCard(result, language);
      return await this._storeCard(card);
    }
    return null;
  }

  async searchByNameMultiple(name, limit = 20) {
    const term = String(name || '').trim();
    if (!term) return [];
    const { results, language } = await fetchCardinfoMultilingual(`fname=${encodeURIComponent(term)}`);
    if (results.length === 0) return [];
    const sliced = results.slice(0, limit);
    const stored = [];
    for (const raw of sliced) {
      const card = await this._normalizeCard(raw, language);
      stored.push(await this._storeCard(card));
    }
    return stored;
  }

  async getArchetypeCards(archetype) {
    const term = String(archetype || '').trim();
    if (!term) return [];
    const { results } = await fetchCardinfoMultilingual(`archetype=${encodeURIComponent(term)}`);
    if (results.length === 0) return [];
    return results.map((raw) => ({
      passcode: String(raw.id),
      name: raw.name,
      type: raw.type,
      archetype: raw.archetype || null,
      attack: raw.atk ?? null,
      defense: raw.def ?? null,
      level: raw.level ?? null,
      race: raw.race || null,
      attribute: raw.attribute || null,
      description: raw.desc || '',
      image_url: raw.card_images?.[0]?.image_url || null,
    }));
  }

  async searchFuzzy(name, passcode) {
    if (passcode) {
      const result = await this.searchByPasscode(passcode);
      if (result) return result;
    }

    if (name) {
      const result = await this.searchByName(name);
      if (result) return result;
    }

    return null;
  }

  async getRandomCards(limit = 5) {
    try {
      const response = await fetch(
        `${API_BASE}/randomcard.php?num=${Math.min(limit, 10)}`,
        { timeout: 10000 }
      );

      if (!response.ok) {
        throw new Error(`YGOPRODeck API error: ${response.status}`);
      }

      const data = await response.json();
      return data.data ? Promise.all(data.data.map((c) => this._normalizeCard(c, 'en'))) : [];
    } catch (error) {
      console.error('Random cards fetch failed:', error.message);
      return [];
    }
  }

  async _normalizeCard(raw, language) {
    const passcode = String(raw.id);
    const remoteImageUrl = raw.card_images?.[0]?.image_url || null;

    let imageUrl = null;
    if (remoteImageUrl) {
      imageUrl = await imageManager.getOrDownloadImage(remoteImageUrl, passcode, language);
    }

    return {
      name: raw.name,
      passcode,
      type: raw.type,
      frame_type: raw.frameType,
      archetype: raw.archetype || null,
      attack: raw.atk || null,
      defense: raw.def || null,
      level: raw.level || null,
      race: raw.race || null,
      attribute: raw.attribute || null,
      description: raw.desc,
      image_url: imageUrl || remoteImageUrl,
      set_code: null,
      language,
      printings: (raw.card_sets || []).map((printing) => ({
        set_code: printing.set_code,
        set_name: printing.set_name || null,
        rarity: printing.set_rarity || '',
      })),
    };
  }

  async _storeCard(card) {
    const { printings = [], ...cardData } = card;
    const stored = await db.upsertCard(cardData);
    for (const printing of printings) {
      await db.upsertCardPrinting(stored.id, printing);
    }
    return {
      ...stored,
      printings: await db.getCardPrintings(stored.id),
    };
  }
}

export const ygoprodeck = new YGOProDeckService();
