import { useEffect, useState } from 'react'
import { api, Card } from '../api'
import { CardImage } from './CardImage'

interface CardDetailModalProps {
  cardId: number | null
  onClose: () => void
}

export function CardDetailModal({ cardId, onClose }: CardDetailModalProps) {
  const [card, setCard] = useState<Card | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (cardId === null) return
    setLoading(true)
    setError(null)
    setCard(null)
    api.getCard(cardId)
      .then(setCard)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar a carta.'))
      .finally(() => setLoading(false))
  }, [cardId])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  if (cardId === null) return null

  const meta = card
    ? [card.type, card.attribute, card.level ? `Nível ${card.level}` : null, card.race].filter(Boolean).join(' · ')
    : ''

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Detalhes da carta"
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-lg bg-black/60"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-md bg-surface border border-outline-variant shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 bg-surface border-b border-outline-variant px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-title-lg text-on-surface truncate">
            {card?.name ?? 'Detalhes da Carta'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </header>

        {loading && (
          <div className="p-gutter-xl text-center text-on-surface-variant">Carregando carta...</div>
        )}

        {error && (
          <div className="m-gutter-lg rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>
        )}

        {card && (
          <div className="p-gutter-lg grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-start">
            <section className="md:col-span-5 rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-md">
              <div className="w-44 aspect-[59/86] rounded-md overflow-hidden bg-surface-container-low border border-outline-variant">
                <CardImage
                  src={card.image_url}
                  alt={card.name}
                  className="w-full h-full object-cover"
                  iconClassName="text-5xl"
                />
              </div>
              <p className="text-body-md text-on-surface-variant text-center">{meta}</p>
              <div className="w-full grid grid-cols-3 gap-gutter-sm text-center">
                <Stat label="ATK" value={card.attack ?? '—'} />
                <Stat label="DEF" value={card.defense ?? '—'} />
                <Stat label="Banlist" value="3x" accent />
              </div>
            </section>

            <div className="md:col-span-7 flex flex-col gap-gutter-md">
              <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg">
                <h3 className="font-headline text-title-md text-on-surface mb-gutter-sm">Descrição</h3>
                <p className="text-body-md text-on-surface-variant whitespace-pre-wrap">
                  {card.description || 'Descrição indisponível.'}
                </p>
              </section>

              <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                <h3 className="font-headline text-title-md text-on-surface">Decks que usam esta carta</h3>
                {card.decks?.length ? card.decks.map((deck) => (
                  <div key={deck.id} className="rounded-sm bg-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-md">
                    <p className="text-label-lg text-on-surface">{deck.name}</p>
                    <span className="font-mono text-label-md text-on-surface-variant tabular-nums">{deck.quantity} cópia(s)</span>
                  </div>
                )) : (
                  <p className="text-body-md text-on-surface-variant">Esta carta ainda não está em nenhum deck.</p>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, accent = false }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className="rounded-sm bg-surface-container-low p-gutter-sm">
      <p className="text-label-sm text-on-surface-variant">{label}</p>
      <p className={`text-title-md tabular-nums ${accent ? 'text-primary' : 'text-on-surface'}`}>{value}</p>
    </div>
  )
}
