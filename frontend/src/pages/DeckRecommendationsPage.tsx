import { useEffect, useState } from 'react'
import { api, Deck, DeckRecommendations } from '../api'
import { CardImage } from '../components/CardImage'
import { CardDetailModal } from '../components/CardDetailModal'

interface DeckRecommendationsPageProps {
  deckId: number
  onBack: () => void
}

export function DeckRecommendationsPage({ deckId, onBack }: DeckRecommendationsPageProps) {
  const [deck, setDeck] = useState<Deck | null>(null)
  const [data, setData] = useState<DeckRecommendations | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState<Record<number, boolean>>({})
  const [added, setAdded] = useState<Record<number, boolean>>({})
  const [archetypeOverride, setArchetypeOverride] = useState('')
  const [modalCardId, setModalCardId] = useState<number | null>(null)

  const load = async (archetype?: string) => {
    setLoading(true)
    setError(null)
    try {
      const [deckData, recs] = await Promise.all([
        api.getDeck(deckId),
        api.getDeckRecommendations(deckId, archetype),
      ])
      setDeck(deckData)
      setData(recs)
    } catch (err: any) {
      const message = err?.response?.data?.error || (err instanceof Error ? err.message : 'Falha ao gerar recomendações.')
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [deckId])

  const handleAdd = async (cardId: number, section: 'main' | 'extra' | 'side', quantity: number) => {
    setAdding((prev) => ({ ...prev, [cardId]: true }))
    try {
      await api.addCardToDeck(deckId, cardId, quantity, section)
      setAdded((prev) => ({ ...prev, [cardId]: true }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível adicionar a carta.')
    } finally {
      setAdding((prev) => ({ ...prev, [cardId]: false }))
    }
  }

  const resolveSection = (role: string, cardType?: string): 'main' | 'extra' | 'side' => {
    const r = role.toLowerCase()
    if (r.includes('side')) return 'side'
    if (r.includes('extra')) return 'extra'
    if (cardType && /(Fusion|Synchro|Xyz|XYZ|Link)/.test(cardType)) return 'extra'
    return 'main'
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <button
            onClick={onBack}
            aria-label="Voltar"
            className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-on-surface">Recomendações</h1>
            <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums truncate">
              {deck?.name || 'Carregando...'}
              {data?.archetype ? ` · ${data.archetype}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(archetypeOverride || undefined)}
          disabled={loading}
          className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg inline-flex items-center gap-gutter-sm disabled:opacity-60"
        >
          <span className="material-symbols-outlined">refresh</span>
          <span className="hidden sm:inline">{loading ? 'Gerando...' : 'Regerar'}</span>
        </button>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-5xl w-full flex flex-col gap-gutter-xl">
        {error && (
          <div className="p-gutter-lg bg-error-container border border-error rounded-md">
            <p className="text-on-error-container font-body text-body-md">{error}</p>
          </div>
        )}

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface">Arquétipo</h2>
          {data && (
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="text-label-md text-on-surface-variant">Arquétipo detectado:</span>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-lg font-semibold">
                {data.detectedArchetype || 'Não identificado'}
              </span>
              {data.archetype !== data.detectedArchetype && (
                <span className="text-label-sm text-on-surface-variant">
                  Análise atual: {data.archetype}
                </span>
              )}
            </div>
          )}
          <p className="text-body-md text-on-surface-variant">
            O arquétipo dominante é detectado pelas cartas do deck. Você pode forçar outro arquétipo (exato, como no YGOPRODeck) e regerar.
          </p>
          <div className="flex flex-col sm:flex-row gap-gutter-sm">
            <input
              type="text"
              placeholder={data?.archetype || 'Ex.: Blue-Eyes, Snake-Eye, Sky Striker'}
              value={archetypeOverride}
              onChange={(e) => setArchetypeOverride(e.target.value)}
              className="flex-1 border border-outline-variant rounded-md px-gutter-md py-gutter-sm bg-surface text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary font-body text-body-md"
            />
            <button
              type="button"
              onClick={() => load(archetypeOverride || undefined)}
              disabled={loading}
              className="px-gutter-lg py-gutter-md rounded-md border border-outline-variant bg-surface-container-low text-label-lg inline-flex items-center justify-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined">search</span>
              Aplicar
            </button>
          </div>
        </section>

        {loading && !data ? (
          <div className="text-center py-gutter-xl">
            <p className="text-on-surface-variant font-body text-body-md">
              Analisando seu deck e consultando a IA...
            </p>
            <p className="text-on-surface-variant font-body text-label-sm mt-gutter-xs">
              Isso pode levar alguns segundos.
            </p>
          </div>
        ) : data ? (
          <>
            <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined">insights</span>
                Análise
              </h2>
              <p className="text-body-md text-on-surface whitespace-pre-line">{data.analysis}</p>
              <p className="text-label-sm text-on-surface-variant">
                {data.poolSize} carta(s) do arquétipo "{data.archetype}" fora do deck foram consideradas.
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
              <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-primary">check_circle</span>
                  Pontos fortes
                </h2>
                <ul className="list-disc list-inside text-body-md text-on-surface space-y-gutter-xs">
                  {data.strengths.length === 0 ? (
                    <li className="text-on-surface-variant">Nenhum identificado.</li>
                  ) : (
                    data.strengths.map((s, i) => <li key={i}>{s}</li>)
                  )}
                </ul>
              </section>
              <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-gutter-sm">
                  <span className="material-symbols-outlined text-error">warning</span>
                  Pontos fracos
                </h2>
                <ul className="list-disc list-inside text-body-md text-on-surface space-y-gutter-xs">
                  {data.weaknesses.length === 0 ? (
                    <li className="text-on-surface-variant">Nenhum identificado.</li>
                  ) : (
                    data.weaknesses.map((w, i) => <li key={i}>{w}</li>)
                  )}
                </ul>
              </section>
            </div>

            <section className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined">recommend</span>
                Cartas recomendadas ({data.recommendations.length})
              </h2>
              {data.recommendations.length === 0 ? (
                <p className="text-on-surface-variant font-body text-body-md">
                  Nenhuma sugestão retornada. Tente regerar ou mudar o arquétipo.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-md">
                  {data.recommendations.map(({ card, reason, suggestedCount, role }) => {
                    const section = resolveSection(role, card.type)
                    const isAdding = adding[card.id]
                    const isAdded = added[card.id]
                    return (
                      <li
                        key={card.id}
                        className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-md flex flex-col sm:flex-row gap-gutter-md"
                      >
                        <button
                          type="button"
                          onClick={() => setModalCardId(card.id)}
                          className="w-24 aspect-[59/86] bg-surface-container-low rounded-sm overflow-hidden shrink-0 self-center sm:self-start"
                        >
                          <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
                        </button>
                        <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                          <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
                            <button
                              type="button"
                              onClick={() => setModalCardId(card.id)}
                              className="font-headline text-title-md text-on-surface text-left truncate"
                            >
                              {card.name}
                            </button>
                            <span className="text-label-sm text-on-surface-variant uppercase tracking-wide">
                              {section} · x{suggestedCount}
                            </span>
                          </div>
                          <p className="text-label-sm text-on-surface-variant">
                            {card.type}
                            {card.race ? ` · ${card.race}` : ''}
                            {card.attribute ? ` · ${card.attribute}` : ''}
                          </p>
                          <p className="text-body-md text-on-surface">{reason}</p>
                          <div className="mt-gutter-xs">
                            <button
                              type="button"
                              disabled={isAdding || isAdded}
                              onClick={() => handleAdd(card.id, section, suggestedCount)}
                              className={`px-gutter-lg py-gutter-sm rounded-md text-label-lg inline-flex items-center gap-gutter-sm ${
                                isAdded
                                  ? 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
                                  : 'bg-primary text-on-primary'
                              } disabled:opacity-60`}
                            >
                              <span className="material-symbols-outlined">
                                {isAdded ? 'check' : 'add_circle'}
                              </span>
                              {isAdded ? 'Adicionado' : isAdding ? 'Adicionando...' : `Adicionar ${suggestedCount}x ao ${section}`}
                            </button>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </main>
      <CardDetailModal cardId={modalCardId} onClose={() => setModalCardId(null)} />
    </div>
  )
}
