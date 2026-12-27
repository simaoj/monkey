import { useState, useEffect } from 'react'
import { api, Deck, Card } from '../api'
import { CardImage } from '../components/CardImage'

interface EditDeckCardsPageProps {
  deckId: number
  onBack: () => void
  onSaved: () => void
}

export function EditDeckCardsPage({ deckId, onBack, onSaved }: EditDeckCardsPageProps) {
  const [deck, setDeck] = useState<Deck | null>(null)
  const [filteredCards, setFilteredCards] = useState<Card[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadDeck = async () => {
      try {
        const deckData = await api.getDeck(deckId)
        setDeck(deckData)
        setFilteredCards(deckData.cards || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha ao carregar deck.')
      } finally {
        setLoading(false)
      }
    }
    loadDeck()
  }, [deckId])

  useEffect(() => {
    if (!deck) return
    if (!searchQuery.trim()) {
      setFilteredCards(deck.cards || [])
      return
    }
    const query = searchQuery.toLowerCase()
    const filtered = (deck.cards || []).filter(
      (card) =>
        card.name.toLowerCase().includes(query) ||
        card.type?.toLowerCase().includes(query) ||
        card.race?.toLowerCase().includes(query)
    )
    setFilteredCards(filtered)
  }, [searchQuery, deck])

  const getSection = (position: number | null | undefined): 'main' | 'extra' | 'side' => {
    if (position === null || position === undefined) return 'main'
    if (position < 40) return 'main'
    if (position < 55) return 'extra'
    return 'side'
  }

  const handleMoveCard = async (card: Card, newSection: 'main' | 'extra' | 'side') => {
    if (!deck) return
    try {
      setError(null)
      // Remove and re-add with new section
      await api.removeCardFromDeck(deckId, card.id)
      await api.addCardToDeck(deckId, card.id, card.quantity || 1, newSection)
      const updatedDeck = await api.getDeck(deckId)
      setDeck(updatedDeck)
      setFilteredCards(updatedDeck.cards || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao mover carta.')
    }
  }

  const handleRemoveCard = async (cardId: number) => {
    if (!deck) return
    try {
      setError(null)
      await api.removeCardFromDeck(deckId, cardId)
      const updatedDeck = await api.getDeck(deckId)
      setDeck(updatedDeck)
      setFilteredCards(updatedDeck.cards || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao remover carta.')
    }
  }

  const mainCount = (deck?.cards || []).filter((c) => getSection(c.position) === 'main').length
  const extraCount = (deck?.cards || []).filter((c) => getSection(c.position) === 'extra').length
  const sideCount = (deck?.cards || []).filter((c) => getSection(c.position) === 'side').length

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-surface">
            Editar cartas do deck
          </h1>
          <p className="text-label-sm text-on-surface-variant">
            Organize e mova cartas entre seções.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center shrink-0"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
      </header>

      {error && <div className="m-gutter-lg rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>}

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-7xl w-full flex flex-col gap-gutter-lg">
        {loading ? (
          <div className="text-center py-gutter-xl text-on-surface-variant">Carregando deck...</div>
        ) : (deck?.cards || []).length === 0 ? (
          <div className="text-center py-gutter-xl text-on-surface-variant">Nenhuma carta no deck.</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md">
                <p className="text-label-lg text-on-surface">Main Deck</p>
                <p className="text-title-lg text-primary font-headline">{mainCount}</p>
              </div>
              <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md">
                <p className="text-label-lg text-on-surface">Extra Deck</p>
                <p className="text-title-lg text-primary font-headline">{extraCount}</p>
              </div>
              <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md">
                <p className="text-label-lg text-on-surface">Side Deck</p>
                <p className="text-title-lg text-primary font-headline">{sideCount}</p>
              </div>
            </div>

            <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <label className="flex flex-col gap-gutter-sm">
                <span className="text-label-lg text-on-surface">Buscar cartas</span>
                <input
                  type="text"
                  placeholder="Por nome, tipo ou raça..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm text-on-surface focus:border-primary focus:ring-primary"
                />
              </label>
            </div>

            <div className="text-label-sm text-on-surface-variant">
              Exibindo {filteredCards.length} de {deck?.cards?.length || 0} cartas
            </div>

            <div className="rounded-md border border-outline-variant bg-surface-container-lowest overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left">
                <thead className="bg-surface-container-low">
                  <tr className="border-b border-outline-variant">
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Carta
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Tipo
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Raça
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Atributo
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Seção
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Qtd.
                    </th>
                    <th scope="col" className="w-16"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((card) => {
                    const currentSection = getSection(card.position)
                    return (
                      <tr key={card.id} className="border-b border-outline-variant last:border-b-0 hover:bg-surface-container-low">
                        <td className="px-gutter-md py-gutter-sm">
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
                              <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
                            </span>
                            <span className="font-headline text-label-lg text-on-surface max-w-xs truncate">{card.name}</span>
                          </div>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-body-md text-on-surface-variant">{card.type}</td>
                        <td className="px-gutter-md py-gutter-sm text-body-md text-on-surface-variant">{card.race || 'N/D'}</td>
                        <td className="px-gutter-md py-gutter-sm text-label-md text-primary">{card.attribute || 'N/D'}</td>
                        <td className="px-gutter-md py-gutter-sm">
                          <div className="flex gap-gutter-xs flex-wrap">
                            {(['main', 'extra', 'side'] as const).map((section) => (
                              <button
                                key={section}
                                type="button"
                                onClick={() => handleMoveCard(card, section)}
                                className={`px-gutter-sm py-gutter-xs rounded-full text-label-sm transition-colors ${
                                  currentSection === section
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                                }`}
                              >
                                {section === 'main' ? 'M' : section === 'extra' ? 'E' : 'S'}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-center text-body-md text-on-surface tabular-nums">
                          {card.quantity || 1}
                        </td>
                        <td className="pr-gutter-sm">
                          <button
                            type="button"
                            onClick={() => handleRemoveCard(card.id)}
                            aria-label={`Remover ${card.name}`}
                            className="w-9 h-9 rounded-md text-error hover:bg-error-container flex items-center justify-center"
                          >
                            <span className="material-symbols-outlined">delete</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="sticky bottom-0 bg-surface border-t border-outline-variant p-gutter-lg">
              <button
                type="button"
                onClick={onSaved}
                className="w-full px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg"
              >
                Pronto
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
