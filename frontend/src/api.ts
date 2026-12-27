import axios from 'axios'

const API_BASE = '/api'

export interface CardEdition {
  printing_id: number
  set_code: string
  set_name?: string
  rarity: string | null
  quantity: number
  collected_at?: string
  collection_updated_at?: string
}

export interface Card {
  id: number
  name: string
  passcode: string
  type: string
  attack?: number
  defense?: number
  level?: number
  race?: string
  attribute?: string
  description?: string
  image_url?: string
  archetype?: string
  set_code?: string
  language?: string
  quantity?: number
  total_quantity?: number
  position?: number | null | undefined
  editions?: CardEdition[]
  printings?: Array<{ set_code: string; set_name?: string; rarity?: string | null }>
  decks?: Array<{ id: number; name: string; quantity: number }>
  sets?: Array<{ set_code: string; name: string; quantity: number }>
}

export interface CardRecognitionResult {
  recognized: {
    name: string
    nameConfidence: number
    passcode: string
    setCode?: string
    languageHint?: string
    artPhash: string
    engine: string
    elapsedMs: number
  }
  resolved: Card | null
  confidence: number
}

export interface Deck {
  id: number
  name: string
  description?: string
  created_at: string
  updated_at: string
  cards: (Card & { quantity: number })[]
}

export interface CardSet {
  id?: number | null
  set_code: string
  code?: string
  name: string
  description?: string
  target_count: number
  card_count: number
}

export const api = {
  // Cards
  async recognizeCard(file: File): Promise<CardRecognitionResult[]> {
    const formData = new FormData()
    formData.append('image', file)
    const { data } = await axios.post(`${API_BASE}/cards/recognize`, formData)
    return data.results
  },

  async searchCards(query: string, type: 'name' | 'passcode' = 'name'): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/cards/search`, {
      params: { q: query, type },
    })
    return data.results
  },

  async getRandomCards(count: number = 5): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/cards/random/${count}`)
    return data.cards || []
  },

  async getCard(id: number): Promise<Card> {
    const { data } = await axios.get(`${API_BASE}/cards/${id}`)
    return data.card
  },

  // Decks
  async createDeck(name: string, description?: string): Promise<Deck> {
    const { data } = await axios.post(`${API_BASE}/decks`, { name, description })
    return data.deck
  },

  async getDecks(): Promise<Deck[]> {
    const { data } = await axios.get(`${API_BASE}/decks`)
    return data.decks
  },

  async getDeck(id: number): Promise<Deck> {
    const { data } = await axios.get(`${API_BASE}/decks/${id}`)
    return data.deck
  },

  async updateDeck(id: number, name: string, description?: string): Promise<Deck> {
    const { data } = await axios.patch(`${API_BASE}/decks/${id}`, { name, description })
    return data.deck
  },

  async addCardToDeck(
    deckId: number,
    cardId: number,
    quantity: number = 1,
    section: 'main' | 'extra' | 'side' = 'main'
  ): Promise<Deck> {
    const { data } = await axios.post(`${API_BASE}/decks/${deckId}/cards`, {
      cardId,
      quantity,
      section,
    })
    return data.deck
  },

  async removeCardFromDeck(deckId: number, cardId: number): Promise<Deck> {
    const { data } = await axios.delete(`${API_BASE}/decks/${deckId}/cards/${cardId}`)
    return data.deck
  },

  async addCardToSet(setCode: string, cardId: number, quantity: number = 1): Promise<any> {
    const { data } = await axios.post(`${API_BASE}/sets/${encodeURIComponent(setCode)}/cards`, {
      cardId,
      quantity,
    })
    return data
  },

  async removeCardFromSet(setCode: string, cardId: number): Promise<any> {
    const { data } = await axios.delete(`${API_BASE}/sets/${encodeURIComponent(setCode)}/cards/${cardId}`)
    return data
  },

  async deleteDeck(id: number): Promise<void> {
    await axios.delete(`${API_BASE}/decks/${id}`)
  },

  // Collection
  async getCollection(): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/collection`)
    return data.cards
  },

  async addCardToCollection(
    cardId: number,
    quantity: number = 1,
    setCode: string = 'UNKNOWN',
    rarity: string = ''
  ): Promise<CardEdition> {
    const { data } = await axios.post(`${API_BASE}/collection/cards`, {
      cardId,
      quantity,
      setCode,
      rarity,
    })
    return data.edition
  },

  async updateEditionQuantity(printingId: number, quantity: number): Promise<CardEdition> {
    const { data } = await axios.patch(`${API_BASE}/collection/printings/${printingId}`, {
      quantity,
    })
    return data.edition
  },

  async getCollectionStats() {
    const { data } = await axios.get(`${API_BASE}/collection/stats`)
    return data.stats
  },

  async searchCollection(
    query: string,
    type?: string,
    attribute?: string
  ): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/collection/search`, {
      params: { q: query, type, attribute },
    })
    return data.cards
  },

  // Sets
  async getSets(): Promise<CardSet[]> {
    const { data } = await axios.get(`${API_BASE}/sets`)
    return data.sets
  },

  async getSet(code: string): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/sets/${code}`)
    return data.cards
  },

  async getSetDetails(code: string): Promise<{ set: CardSet | null; cards: Card[] }> {
    const { data } = await axios.get(`${API_BASE}/sets/${encodeURIComponent(code)}`)
    return {
      set: data.set ? { ...data.set, set_code: data.set.code, card_count: data.count } : null,
      cards: data.cards,
    }
  },

  async createSet(
    name: string,
    description?: string,
    targetCount: number = 0
  ): Promise<CardSet> {
    const { data } = await axios.post(`${API_BASE}/sets`, { name, description, targetCount })
    return data.set
  },

  async updateSet(
    currentCode: string,
    code: string,
    name: string,
    description?: string,
    targetCount: number = 0
  ): Promise<CardSet> {
    const { data } = await axios.patch(`${API_BASE}/sets/${encodeURIComponent(currentCode)}`, {
      code,
      name,
      description,
      targetCount,
    })
    return data.set
  },

  async getSetStats(code: string) {
    const { data } = await axios.get(`${API_BASE}/sets/${code}/stats`)
    return data.stats
  },

  // Health
  async getHealth() {
    const { data } = await axios.get('/health')
    return data
  },
}
