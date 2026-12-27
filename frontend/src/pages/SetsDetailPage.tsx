import { useEffect, useState } from 'react'
import { api, Card, CardSet } from '../api'
import { CardImage } from '../components/CardImage'

interface SetsDetailPageProps {
  initialSetCode?: string | null
  onCardClick?: (cardId: number) => void
  onNavigateToScanner?: () => void
  onCreate: () => void
  onEdit: (setCode: string) => void
}

export function SetsDetailPage({ initialSetCode, onCardClick, onNavigateToScanner, onCreate, onEdit }: SetsDetailPageProps) {
  const [sets, setSets] = useState<CardSet[]>([])
  const [selectedSet, setSelectedSet] = useState<CardSet | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.getSets()
      .then((items) => {
        setSets(items)
        setSelectedSet(items.find((item) => item.set_code === initialSetCode) ?? items[0] ?? null)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar os sets.'))
      .finally(() => setLoading(false))
  }, [initialSetCode])

  useEffect(() => {
    if (!selectedSet) return
    setLoading(true)
    api.getSet(selectedSet.set_code)
      .then(setCards)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar as cartas.'))
      .finally(() => setLoading(false))
  }, [selectedSet])

  const total = selectedSet?.card_count ?? cards.length

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-surface truncate">
            {selectedSet?.name ?? 'Sets físicos'}
          </h1>
          <p className="text-label-sm lg:text-body-md text-on-surface-variant">
            {selectedSet ? `${total} cartas catalogadas na coleção` : 'Acompanhe sua coleção por set.'}
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {selectedSet && (
            <button type="button" aria-label="Editar set" onClick={() => onEdit(selectedSet.set_code)} className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
              <span className="material-symbols-outlined">edit</span>
            </button>
          )}
          <button type="button" aria-label="Criar set" onClick={onCreate} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md bg-primary text-on-primary flex items-center justify-center gap-gutter-sm">
            <span className="material-symbols-outlined">add</span>
            <span className="hidden lg:inline text-label-lg">Novo set</span>
          </button>
          <button type="button" aria-label="Escanear carta do set" onClick={onNavigateToScanner} className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
            <span className="material-symbols-outlined">photo_camera</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-6xl w-full flex flex-col gap-gutter-lg lg:gap-gutter-xl">
        {sets.length > 0 && (
          <label className="flex flex-col gap-gutter-xs max-w-sm">
            <span className="text-label-sm text-on-surface-variant">Set selecionado</span>
            <select
              value={selectedSet?.set_code ?? ''}
              onChange={(event) => setSelectedSet(sets.find((set) => set.set_code === event.target.value) ?? null)}
              className="rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface text-body-md focus:border-primary focus:ring-primary"
            >
              {sets.map((set) => (
                <option key={set.set_code} value={set.set_code}>
                  {set.name} · {set.card_count} cartas
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedSet && (
          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-end justify-between gap-gutter-md">
              <div>
                <p className="text-label-sm text-on-surface-variant">Progresso do fichário físico</p>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">{cards.length} cartas</p>
              </div>
              <span className="text-title-lg text-primary tabular-nums">Catalogado</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
              <div className="h-full w-full rounded-full bg-primary" />
            </div>
          </section>
        )}

        <div className="flex items-center gap-gutter-sm overflow-x-auto pb-gutter-xs">
          <button className="shrink-0 px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary text-label-md">
            Todas
          </button>
          <button className="shrink-0 px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant text-label-md">
            Possuídas ({cards.length})
          </button>
        </div>

        {error && (
          <div className="rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>
        )}

        {loading ? (
          <p className="py-gutter-xl text-center text-on-surface-variant">Carregando cartas...</p>
        ) : cards.length > 0 ? (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm lg:gap-gutter-lg" aria-label="Cartas do set">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onCardClick?.(card.id)}
                className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md lg:p-gutter-lg flex items-center justify-between gap-gutter-md hover:border-primary text-left"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-14 lg:w-12 lg:h-16 rounded-sm shrink-0 bg-surface-container-low overflow-hidden">
                    <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-headline text-title-md text-on-surface truncate">{card.name}</h2>
                    <p className="text-label-sm text-on-surface-variant truncate">
                      {card.set_code || selectedSet?.set_code} · {card.race || card.type}
                    </p>
                  </div>
                </div>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-sm tabular-nums">
                  1x
                </span>
              </button>
            ))}
          </section>
        ) : (
          <p className="py-gutter-xl text-center text-on-surface-variant">Nenhuma carta catalogada neste set.</p>
        )}
      </main>
    </div>
  )
}
