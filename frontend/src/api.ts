import axios from 'axios'

const API_BASE = '/api'
axios.defaults.withCredentials = true
let activeCollectionOwner: number | null = null
axios.interceptors.request.use((config) => {
  if (activeCollectionOwner !== null && /^\/api\/(cards|decks|sets|collection)(\/|$)/.test(config.url || '')) {
    config.headers['X-Collection-Owner'] = String(activeCollectionOwner)
  }
  return config
})

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && !String(error?.config?.url || '').includes('/auth/')) {
      window.dispatchEvent(new Event('monkey:unauthorized'))
    } else if (error?.response?.status === 403
      && /^\/api\/(cards|decks|sets|collection)(\/|$)/.test(String(error?.config?.url || ''))) {
      window.dispatchEvent(new Event('monkey:collection-forbidden'))
    }
    return Promise.reject(error)
  }
)

export interface User {
  id: number
  name: string
  displayName: string
  email: string
  created_at: string
}

export interface SharedCollection {
  ownerId: number
  ownerName: string
  ownerEmail: string
  collectionName: string
  isOwner: boolean
}

export interface CollectionMember {
  id: number
  name: string
  email: string
}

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
  featured_card_id?: number | null
  featured_card_image_url?: string | null
  featured_card_name?: string | null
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
  preview_cards?: Array<{ id: number; name: string; image_url?: string | null }>
}

export interface DeckRecommendation {
  card: Card
  reason: string
  suggestedCount: number
  role: string
}

export interface DeckRecommendations {
  archetype: string
  detectedArchetype: string | null
  analysis: string
  strengths: string[]
  weaknesses: string[]
  recommendations: DeckRecommendation[]
  poolSize: number
}

export const api = {
  setActiveCollection(ownerId: number | null) {
    activeCollectionOwner = ownerId
  },

  async getSharedCollections(): Promise<SharedCollection[]> {
    const { data } = await axios.get(`${API_BASE}/sharing/collections`)
    return data.collections
  },

  async renameMyCollection(name: string): Promise<string> {
    const { data } = await axios.patch(`${API_BASE}/sharing/collections/mine`, { name })
    return data.collectionName
  },

  async getCollectionMembers(): Promise<CollectionMember[]> {
    const { data } = await axios.get(`${API_BASE}/sharing/members`)
    return data.members
  },

  async removeCollectionMember(memberId: number): Promise<void> {
    await axios.delete(`${API_BASE}/sharing/members/${memberId}`)
  },

  async createCollectionInvite(): Promise<{ token: string; expiresAt: number }> {
    const { data } = await axios.post(`${API_BASE}/sharing/invites`)
    return data
  },

  async getCollectionInvite(token: string): Promise<{ ownerId: number; ownerName: string; collectionName: string; expiresAt: number }> {
    const { data } = await axios.get(`${API_BASE}/sharing/invites/${encodeURIComponent(token)}`)
    return data.invite
  },

  async acceptCollectionInvite(token: string): Promise<number> {
    const { data } = await axios.post(`${API_BASE}/sharing/invites/${encodeURIComponent(token)}/accept`)
    return data.ownerId
  },

  // Authentication
  async getAuthConfig(): Promise<{ signupEnabled: boolean }> {
    const { data } = await axios.get(`${API_BASE}/auth/config`)
    return data
  },

  async signup(name: string, email: string, password: string): Promise<User> {
    const { data } = await axios.post(`${API_BASE}/auth/signup`, { name, email, password })
    return data.user
  },

  async signin(email: string, password: string): Promise<User> {
    const { data } = await axios.post(`${API_BASE}/auth/signin`, { email, password })
    return data.user
  },

  async signout(): Promise<void> {
    await axios.post(`${API_BASE}/auth/signout`)
  },

  async getCurrentUser(): Promise<User> {
    const { data } = await axios.get(`${API_BASE}/auth/me`)
    return data.user
  },

  async updateDisplayName(displayName: string): Promise<User> {
    const { data } = await axios.patch(`${API_BASE}/auth/me`, { displayName })
    return data.user
  },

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

  async searchCardsOnline(query: string): Promise<Card[]> {
    const { data } = await axios.get(`${API_BASE}/cards/search`, {
      params: { q: query, source: 'online' },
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

  async setDeckFeaturedCard(id: number, cardId: number | null): Promise<Deck> {
    const { data } = await axios.patch(`${API_BASE}/decks/${id}`, { featuredCardId: cardId })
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

  async getDeckRecommendations(deckId: number, archetype?: string): Promise<DeckRecommendations> {
    const { data } = await axios.post(`${API_BASE}/decks/${deckId}/recommendations`, {
      archetype: archetype || undefined,
    }, { timeout: 90000 })
    return {
      archetype: data.archetype,
      detectedArchetype: data.detectedArchetype || null,
      analysis: data.analysis,
      strengths: data.strengths || [],
      weaknesses: data.weaknesses || [],
      recommendations: data.recommendations || [],
      poolSize: data.poolSize || 0,
    }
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
