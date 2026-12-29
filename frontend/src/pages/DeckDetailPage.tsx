import { useState, useEffect } from 'react'
import { api, Deck } from '../api'
import { CardImage } from '../components/CardImage'
import { CardDetailModal } from '../components/CardDetailModal'

interface DeckDetailPageProps {
  deckId: number
  onBack: () => void
  onNavigateToScanner: () => void
  onEdit: () => void
  onAddCards: () => void
  onEditCards: () => void
  onRecommendations: () => void
}

export function DeckDetailPage({ deckId, onBack, onNavigateToScanner, onEdit, onAddCards, onEditCards, onRecommendations }: DeckDetailPageProps) {
  const [deck, setDeck] = useState<Deck | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalCardId, setModalCardId] = useState<number | null>(null)

  useEffect(() => {
    const loadDeck = async () => {
      try {
        const deckData = await api.getDeck(deckId)
        setDeck(deckData)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load deck')
      } finally {
        setLoading(false)
      }
    }

    loadDeck()
  }, [deckId])

  const handleSetFeatured = async (cardId: number) => {
    if (!deck) return
    const nextId = deck.featured_card_id === cardId ? null : cardId
    try {
      const updated = await api.setDeckFeaturedCard(deckId, nextId)
      setDeck(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao definir carta destaque.')
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-on-surface-variant font-body text-body-md">Carregando deck...</p>
      </div>
    )
  }

  if (!deck) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-on-surface-variant font-body text-body-md">Deck não encontrado</p>
      </div>
    )
  }

  const isExtraDeckCard = (type?: string) =>
    !!type && (type.includes('Fusion') || type.includes('Synchro') || type.includes('Xyz') || type.includes('XYZ') || type.includes('Link'))

  const mainDeckCards = deck.cards?.filter((c) => !isExtraDeckCard(c.type) && (c.type?.includes('Monster') || c.type?.includes('Spell') || c.type?.includes('Trap'))).slice(0, 40) || []
  const extraDeckCards = deck.cards?.filter((c) => isExtraDeckCard(c.type)).slice(0, 15) || []
  const sideDeckCards = deck.cards?.slice(55, 70) || []

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header */}
      <header className="bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <button
            onClick={onBack}
            aria-label="Voltar para Decks"
            className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-on-surface">{deck.name}</h1>
            <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {deck.description || 'Formato não definido'} · {deck.cards?.length || 0} cartas
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm flex-wrap">
          <button onClick={onEdit} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest inline-flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined">edit</span>
            <span className="hidden lg:inline text-label-lg">Editar deck</span>
          </button>
          <button onClick={onAddCards} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest inline-flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined">add_circle</span>
            <span className="hidden lg:inline text-label-lg">Adicionar cartas</span>
          </button>
          <button onClick={onEditCards} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest inline-flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined">manage_history</span>
            <span className="hidden lg:inline text-label-lg">Organizar cartas</span>
          </button>
          <button onClick={onRecommendations} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest inline-flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined">tips_and_updates</span>
            <span className="hidden lg:inline text-label-lg">Recomendações</span>
          </button>
          <button
            onClick={onNavigateToScanner}
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-gutter-sm px-gutter-md lg:px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary font-body text-label-lg hover:bg-primary-container transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-xl">photo_camera</span>
            <span className="hidden lg:inline">Escanear para este deck</span>
            <span className="lg:hidden">Escanear</span>
          </button>
        </div>
      </header>

      {/* Error State */}
      {error && (
        <div className="p-gutter-lg bg-error-container border border-error rounded-md m-gutter-lg">
          <p className="text-on-error-container font-body text-body-md">{error}</p>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-gutter-lg lg:p-gutter-xl w-full flex flex-col gap-gutter-xl">
        <Section title="Main Deck" cardCount={mainDeckCards.length} cards={mainDeckCards} onCardClick={setModalCardId} featuredCardId={deck.featured_card_id ?? null} onSetFeatured={handleSetFeatured} />
        <Section title="Extra Deck" cardCount={extraDeckCards.length} cards={extraDeckCards} onCardClick={setModalCardId} featuredCardId={deck.featured_card_id ?? null} onSetFeatured={handleSetFeatured} />
        <Section title="Side Deck" cardCount={sideDeckCards.length} cards={sideDeckCards} onCardClick={setModalCardId} featuredCardId={deck.featured_card_id ?? null} onSetFeatured={handleSetFeatured} />
      </main>

      <CardDetailModal cardId={modalCardId} onClose={() => setModalCardId(null)} />
    </div>
  )
}

function Section({ title, cardCount, cards, onCardClick, featuredCardId, onSetFeatured }: { title: string; cardCount: number; cards: any[]; onCardClick: (cardId: number) => void; featuredCardId: number | null; onSetFeatured: (cardId: number) => void }) {
  return (
    <section className="w-full rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
        <h2 className="font-headline text-title-lg text-on-surface">{title}</h2>
        <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">{cardCount} cartas</span>
      </div>

      <div className="flex flex-row gap-gutter-sm overflow-x-auto">
        {cards.length > 0 ? (
          cards.map((card, idx) => {
            const isFeatured = featuredCardId === card.id
            return (
              <div key={idx} className="shrink-0 w-40 flex flex-col gap-gutter-sm p-gutter-sm rounded-sm hover:bg-surface-container-low transition-colors duration-state-change">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => onCardClick(card.id)}
                    aria-label={`Ver detalhes de ${card.name}`}
                    className="block w-full aspect-[59/86] rounded-sm border border-outline-variant bg-surface-container-low overflow-hidden"
                  >
                    <CardImage
                      src={card.image_url}
                      alt={card.name}
                      className="w-full h-full object-cover"
                      iconClassName="text-base"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onSetFeatured(card.id) }}
                    aria-label={isFeatured ? 'Remover destaque' : 'Definir como carta destaque'}
                    aria-pressed={isFeatured}
                    className={`absolute top-gutter-xs right-gutter-xs w-8 h-8 rounded-full flex items-center justify-center shadow ${
                      isFeatured ? 'bg-primary text-on-primary' : 'bg-surface-container-lowest/80 text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="material-symbols-outlined text-lg">
                      {isFeatured ? 'star' : 'star_border'}
                    </span>
                  </button>
                </div>
                <div className="min-w-0 flex items-center justify-between gap-gutter-sm">
                  <div className="min-w-0">
                    <p className="text-label-md text-on-surface font-body truncate">{card.name}</p>
                    {card.set_code && card.set_code !== 'UNKNOWN' && (
                      <p className="font-mono text-mono-sm text-on-surface-variant truncate">{card.set_code}</p>
                    )}
                  </div>
                  <span className="font-mono text-label-md text-primary tabular-nums shrink-0">{card.quantity || 1}/3</span>
                </div>
              </div>
            )
          })
        ) : (
          <p className="w-full text-center py-gutter-lg text-on-surface-variant font-body text-body-md">Nenhuma carta adicionada</p>
        )}
      </div>
    </section>
  )
}
