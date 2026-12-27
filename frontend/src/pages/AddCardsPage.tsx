import { useState, useEffect } from 'react'
import { api, Card } from '../api'
import { CardImage } from '../components/CardImage'

interface AddCardsPageProps {
  targetType: 'deck' | 'set'
  targetId: string | number
  onCancel: () => void
  onSaved: () => void
}

export function AddCardsPage({ targetType, targetId, onCancel, onSaved }: AddCardsPageProps) {
  const [cards, setCards] = useState<Card[]>([])
  const [filteredCards, setFilteredCards] = useState<Card[]>([])
  const [selectedCards, setSelectedCards] = useState<Record<number, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deckSection, setDeckSection] = useState<'main' | 'extra' | 'side'>('main')

  useEffect(() => {
    const loadCollection = async () => {
      try {
        const collectionCards = await api.getCollection()
        setCards(collectionCards)
        setFilteredCards(collectionCards)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Falha ao carregar coleção.')
      } finally {
        setLoading(false)
      }
    }
    loadCollection()
  }, [])

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredCards(cards)
      return
    }
    const query = searchQuery.toLowerCase()
    const filtered = cards.filter(
      (card) =>
        card.name.toLowerCase().includes(query) ||
        card.type?.toLowerCase().includes(query) ||
        card.race?.toLowerCase().includes(query)
    )
    setFilteredCards(filtered)
  }, [searchQuery, cards])

  const handleAddCards = async () => {
    if (Object.keys(selectedCards).length === 0) {
      setError('Selecione ao menos uma carta.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      for (const [cardIdStr, quantity] of Object.entries(selectedCards)) {
        const cardId = Number(cardIdStr)
        if (targetType === 'deck') {
          await api.addCardToDeck(Number(targetId), cardId, quantity, deckSection)
        } else {
          await api.addCardToSet(String(targetId), cardId, quantity)
        }
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível adicionar cartas.')
    } finally {
      setSaving(false)
    }
  }

  const toggleCard = (cardId: number) => {
    setSelectedCards((prev) => {
      const newSelected = { ...prev }
      if (newSelected[cardId]) {
        delete newSelected[cardId]
      } else {
        newSelected[cardId] = 1
      }
      return newSelected
    })
  }

  const updateQuantity = (cardId: number, quantity: number) => {
    setSelectedCards((prev) => ({
      ...prev,
      [cardId]: Math.max(1, quantity),
    }))
  }

  const totalSelected = Object.values(selectedCards).reduce((sum, qty) => sum + qty, 0)

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-sm">
        <div className="min-w-0">
          <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-surface">
            Adicionar cartas {targetType === 'deck' ? 'ao deck' : 'ao set'}
          </h1>
          <p className="text-label-sm text-on-surface-variant">
            Selecione cartas da sua coleção e defina quantidade.
          </p>
        </div>
      </header>

      {error && <div className="m-gutter-lg rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>}

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-7xl w-full flex flex-col gap-gutter-lg">
        {loading ? (
          <div className="text-center py-gutter-xl text-on-surface-variant">Carregando coleção...</div>
        ) : cards.length === 0 ? (
          <div className="text-center py-gutter-xl text-on-surface-variant">Nenhuma carta na coleção.</div>
        ) : (
          <>
            {targetType === 'deck' && (
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
                <label className="flex flex-col gap-gutter-sm">
                  <span className="text-label-lg text-on-surface">Seção do Deck</span>
                  <div className="flex gap-gutter-sm">
                    {(['main', 'extra', 'side'] as const).map((section) => (
                      <button
                        key={section}
                        type="button"
                        onClick={() => setDeckSection(section)}
                        className={`px-gutter-lg py-gutter-md rounded-md text-label-lg transition-colors ${
                          deckSection === section
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low border border-outline-variant text-on-surface'
                        }`}
                      >
                        {section === 'main' ? 'Main' : section === 'extra' ? 'Extra' : 'Side'}
                      </button>
                    ))}
                  </div>
                </label>
              </div>
            )}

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
              Exibindo {filteredCards.length} de {cards.length} cartas
            </div>

            <div className="rounded-md border border-outline-variant bg-surface-container-lowest overflow-x-auto">
              <table className="w-full min-w-[800px] border-collapse text-left">
                <thead className="bg-surface-container-low">
                  <tr className="border-b border-outline-variant">
                    <th scope="col" className="w-12 px-gutter-md py-gutter-sm">
                      <input
                        type="checkbox"
                        checked={filteredCards.length > 0 && filteredCards.every((c) => selectedCards[c.id] !== undefined)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            const newSelected: Record<number, number> = {}
                            filteredCards.forEach((c) => {
                              newSelected[c.id] = 1
                            })
                            setSelectedCards(newSelected)
                          } else {
                            const newSelected = { ...selectedCards }
                            filteredCards.forEach((c) => {
                              delete newSelected[c.id]
                            })
                            setSelectedCards(newSelected)
                          }
                        }}
                        className="w-5 h-5 rounded border-outline-variant cursor-pointer"
                      />
                    </th>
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
                    <th scope="col" className="w-28 px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">
                      Quantidade
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((card) => (
                    <tr key={card.id} className="border-b border-outline-variant last:border-b-0 hover:bg-surface-container-low">
                      <td className="px-gutter-md py-gutter-sm">
                        <input
                          type="checkbox"
                          checked={!!selectedCards[card.id]}
                          onChange={() => toggleCard(card.id)}
                          className="w-5 h-5 rounded border-outline-variant cursor-pointer"
                        />
                      </td>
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
                        {selectedCards[card.id] !== undefined ? (
                          <div className="flex items-center gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => updateQuantity(card.id, selectedCards[card.id] - 1)}
                              disabled={selectedCards[card.id] <= 1}
                              className="w-6 h-6 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center text-xs disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              −
                            </button>
                            <input
                              type="number"
                              min="1"
                              max="9999"
                              value={selectedCards[card.id]}
                              onChange={(e) => updateQuantity(card.id, Number(e.target.value))}
                              className="w-12 rounded border border-outline-variant bg-surface-container-low px-gutter-xs py-gutter-xs text-center text-label-sm tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => updateQuantity(card.id, selectedCards[card.id] + 1)}
                              className="w-6 h-6 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center text-xs"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span className="text-label-sm text-on-surface-variant">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="sticky bottom-0 bg-surface border-t border-outline-variant p-gutter-lg flex flex-col-reverse sm:flex-row sm:justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={onCancel}
                className="px-gutter-lg py-gutter-md rounded-md border border-outline-variant bg-surface-container-low text-label-lg"
              >
                Cancelar
              </button>
              <div className="flex items-center gap-gutter-sm">
                <span className="text-label-lg text-on-surface-variant">{totalSelected} carta(s) selecionada(s)</span>
                <button
                  type="button"
                  disabled={totalSelected === 0 || saving}
                  onClick={handleAddCards}
                  className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {saving ? 'Adicionando...' : 'Adicionar'}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
