import { useEffect, useState } from 'react'
import { api, Card } from '../api'
import { CardImage } from '../components/CardImage'

interface CardDetailPageProps {
  cardId: number | null
  onBack: () => void
  onScan?: () => void
  onDeckClick?: (deckId: number) => void
}

export function CardDetailPage({ cardId, onBack, onScan, onDeckClick }: CardDetailPageProps) {
  const [card, setCard] = useState<Card | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingPrintingId, setEditingPrintingId] = useState<number | null>(null)
  const [editingQuantity, setEditingQuantity] = useState<number>(0)

  useEffect(() => {
    if (!cardId) {
      setLoading(false)
      return
    }
    api.getCard(cardId)
      .then(setCard)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar a carta.'))
      .finally(() => setLoading(false))
  }, [cardId])

  const handleUpdateEditionQuantity = async (printingId: number, quantity: number) => {
    try {
      await api.updateEditionQuantity(printingId, quantity)
      if (card?.editions) {
        const updated = card.editions.map((e) =>
          e.printing_id === printingId ? { ...e, quantity } : e
        )
        setCard({ ...card, editions: updated })
      }
      setEditingPrintingId(null)
      setEditingQuantity(0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao atualizar quantidade.')
    }
  }

  if (loading) {
    return <div className="flex-1 grid place-items-center text-on-surface-variant">Carregando carta...</div>
  }
  if (!card) {
    return <div className="flex-1 grid place-items-center text-on-surface-variant">Carta não encontrada.</div>
  }

  const meta = [card.type, card.attribute, card.level ? `Nível ${card.level}` : null, card.race]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar"
            className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-surface truncate">
              <span className="lg:hidden">Detalhes da Carta</span>
              <span className="hidden lg:inline">{card.name}</span>
            </h1>
            <p className="text-label-sm text-on-surface-variant truncate">
              ID {card.passcode}{card.editions?.length ? ` · ${card.editions.length} edições` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onScan}
          aria-label="Escanear outra cópia"
          className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md bg-primary text-on-primary flex items-center justify-center gap-gutter-sm shrink-0"
        >
          <span className="material-symbols-outlined">photo_camera</span>
          <span className="hidden lg:inline text-label-lg">Escanear cópia</span>
        </button>
      </header>

      {error && <div className="m-gutter-lg rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>}

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
        <section className="lg:col-span-4 rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col items-center gap-gutter-lg">
          <div className="w-44 h-60 lg:w-full lg:max-w-xs lg:h-auto lg:aspect-[3/4] rounded-md overflow-hidden bg-surface-container-low border border-outline-variant">
            <CardImage
              src={card.image_url}
              alt={card.name}
              className="w-full h-full object-cover"
              iconClassName="text-5xl"
            />
          </div>
          <div className="lg:hidden w-full text-center">
            <h2 className="font-headline text-headline-md text-on-surface">{card.name}</h2>
            <p className="text-body-md text-on-surface-variant">{meta}</p>
          </div>
          <div className="w-full grid grid-cols-3 gap-gutter-sm text-center">
            <Stat label="ATK" value={card.attack ?? '—'} />
            <Stat label="DEF" value={card.defense ?? '—'} />
            <Stat label="Banlist" value="3x" accent />
          </div>
        </section>

        <div className="lg:col-span-8 flex flex-col gap-gutter-lg lg:gap-gutter-xl">
          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg">
            <h2 className="font-headline text-title-lg text-on-surface mb-gutter-sm">Descrição da Carta</h2>
            <p className="text-body-md lg:text-body-lg text-on-surface-variant whitespace-pre-wrap max-w-prose">
              {card.description || 'Descrição indisponível.'}
            </p>
          </section>

          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-on-surface">
              Edições na sua coleção ({card.editions?.length ?? 0})
            </h2>
            {card.editions?.length ? card.editions.map((edition) => (
              <div key={edition.printing_id} className="rounded-sm bg-surface-container-low p-gutter-md flex items-center justify-between gap-gutter-md">
                <div>
                  <p className="text-label-lg text-on-surface">{edition.set_code}</p>
                  <p className="text-body-md text-on-surface-variant">{edition.rarity || 'Sem raridade'}</p>
                </div>
                {editingPrintingId === edition.printing_id ? (
                  <div className="flex items-center gap-gutter-sm">
                    <input
                      type="number"
                      min="0"
                      max="9999"
                      value={editingQuantity}
                      onChange={(e) => setEditingQuantity(Math.max(0, Number(e.target.value)))}
                      className="w-16 rounded-md border border-outline-variant bg-surface px-gutter-sm py-gutter-xs text-on-surface text-center tabular-nums"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdateEditionQuantity(edition.printing_id, editingQuantity)}
                      className="px-gutter-sm py-gutter-xs rounded-md bg-primary text-on-primary text-label-sm"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPrintingId(null)}
                      className="px-gutter-sm py-gutter-xs rounded-md border border-outline-variant text-label-sm"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPrintingId(edition.printing_id)
                      setEditingQuantity(edition.quantity)
                    }}
                    className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-sm tabular-nums hover:bg-primary hover:text-on-primary"
                  >
                    {edition.quantity}x
                  </button>
                )}
              </div>
            )) : (
              <p className="text-body-md text-on-surface-variant">Nenhuma edição na coleção.</p>
            )}
          </section>

          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg text-on-surface">Decks que utilizam esta carta</h2>
            {card.decks?.length ? card.decks.map((deck) => (
              <button
                key={deck.id}
                type="button"
                onClick={() => onDeckClick?.(deck.id)}
                className="rounded-sm bg-surface-container-low p-gutter-md flex items-center justify-between text-left hover:bg-surface-container"
              >
                <div>
                  <p className="font-headline text-title-md text-on-surface">{deck.name}</p>
                  <p className="text-body-md text-on-surface-variant">{deck.quantity} cópia(s)</p>
                </div>
                <span className="material-symbols-outlined text-outline">chevron_right</span>
              </button>
            )) : (
              <p className="text-body-md text-on-surface-variant">Esta carta ainda não está em nenhum deck.</p>
            )}
          </section>
        </div>
      </main>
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
