import { useState, useEffect } from 'react'
import { api, Deck } from '../api'
import { MonkeyLogo } from '../components/MonkeyLogo'
import { CardImage } from '../components/CardImage'
import monkeyTitle from '../assets/monkey.svg'

interface DecksHomePageProps {
  onNavigateToDeck: (deckId: number) => void
  onNavigateToScanner: () => void
  onNavigateToSets: () => void
  onNavigateToCards: () => void
  onCreateDeck: () => void
}

export function DecksHomePage({
  onNavigateToDeck,
  onNavigateToScanner,
  onNavigateToSets,
  onNavigateToCards,
  onCreateDeck,
}: DecksHomePageProps) {
  const [decks, setDecks] = useState<Deck[]>([])
  const [filteredDecks, setFilteredDecks] = useState<Deck[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterStatus, setFilterStatus] = useState<'all' | 'complete' | 'missing'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadDecks = async () => {
      try {
        const allDecks = await api.getDecks()
        setDecks(allDecks)
        setFilteredDecks(allDecks)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load decks')
      } finally {
        setLoading(false)
      }
    }

    loadDecks()
  }, [])

  useEffect(() => {
    let filtered = decks

    if (searchQuery) {
      filtered = filtered.filter((deck) =>
        deck.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (filterStatus !== 'all') {
      filtered = filtered.filter((deck) => {
        const totalCards = deck.cards?.reduce((sum, c) => sum + (c.quantity || 1), 0) || 0
        const maxCards = 70
        if (filterStatus === 'complete') return totalCards === maxCards
        if (filterStatus === 'missing') return totalCards < maxCards
        return true
      })
    }

    setFilteredDecks(filtered)
  }, [searchQuery, filterStatus, decks])

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <div className="lg:hidden w-9 h-9 rounded-md bg-primary flex items-center justify-center shrink-0">
            <MonkeyLogo size={29} />
          </div>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md lg:text-headline-lg leading-tight text-on-surface flex items-center">
              <img src={monkeyTitle} alt="Monkey" className="lg:hidden h-6 w-auto" />
              <span className="hidden lg:inline">Decks disponíveis</span>
            </h1>
            <p className="text-label-sm lg:text-body-md text-on-surface-variant truncate">
              <span className="lg:hidden">Controle de Decks &amp; Coleção</span>
              <span className="hidden lg:inline">Gerencie listas competitivas, cartas faltantes e legalidade no formato.</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <button
            onClick={onNavigateToScanner}
            aria-label="Escanear carta"
            className="shrink-0 w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface inline-flex items-center justify-center gap-gutter-sm"
          >
            <span className="material-symbols-outlined text-xl">photo_camera</span>
            <span className="hidden lg:inline text-label-lg">Escanear carta</span>
          </button>
          <button
            onClick={onCreateDeck}
            className="shrink-0 px-gutter-md lg:px-gutter-lg py-gutter-sm lg:py-gutter-md rounded-md bg-primary text-on-primary inline-flex items-center justify-center gap-gutter-sm text-label-md lg:text-label-lg"
          >
            <span className="material-symbols-outlined text-xl">add</span>
            <span>Novo deck</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-6xl w-full flex flex-col gap-gutter-lg lg:gap-gutter-xl">
        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <form
            onSubmit={(e) => e.preventDefault()}
            role="search"
            className="w-full max-w-md flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-gutter-sm focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
          >
            <span className="material-symbols-outlined text-outline">search</span>
            <input
              type="search"
              aria-label="Buscar decks por nome ou formato"
              placeholder="Buscar decks, arquétipos ou formato..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border-0 bg-transparent p-0 text-body-md text-on-surface placeholder:text-outline focus:ring-0"
            />
          </form>

          <div className="flex items-center gap-gutter-sm overflow-x-auto pb-gutter-xs" role="group" aria-label="Filtrar decks">
            {(['all', 'complete', 'missing'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                aria-pressed={filterStatus === status}
                className={`px-gutter-md py-gutter-xs rounded-full text-label-md transition-colors duration-state-change font-body ${
                  filterStatus === status
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {status === 'all' && `Todos (${decks.length})`}
                {status === 'complete' && `Completos (${decks.filter(d => {
                  const total = d.cards?.reduce((sum, c) => sum + (c.quantity || 1), 0) || 0
                  return total === 70
                }).length})`}
                {status === 'missing' && `Faltam cartas (${decks.filter(d => {
                  const total = d.cards?.reduce((sum, c) => sum + (c.quantity || 1), 0) || 0
                  return total < 70
                }).length})`}
              </button>
            ))}
          </div>
        </div>

        <section className="lg:hidden grid grid-cols-2 gap-gutter-md" aria-label="Acesso rápido à coleção">
          <button
            type="button"
            onClick={onNavigateToSets}
            className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:border-primary text-left"
          >
            <div>
              <p className="text-label-md text-on-surface">Sets físicos</p>
              <p className="text-label-sm text-on-surface-variant">Ver coleções</p>
            </div>
            <span className="material-symbols-outlined text-primary">inventory_2</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToCards}
            className="rounded-md bg-surface-container-low border border-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm hover:border-primary text-left"
          >
            <div>
              <p className="text-label-md text-on-surface">Catálogo</p>
              <p className="text-label-sm text-on-surface-variant">Ver cartas</p>
            </div>
            <span className="material-symbols-outlined text-primary">style</span>
          </button>
        </section>

        <div className="flex items-center justify-between">
          <h2 className="lg:hidden font-headline text-title-lg">Decks disponíveis</h2>
          <span className="lg:hidden text-label-sm text-on-surface-variant tabular-nums">{filteredDecks.length} decks</span>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-gutter-lg bg-error-container border border-error rounded-md">
            <p className="text-on-error-container font-body text-body-md">{error}</p>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="text-center py-gutter-xl">
            <p className="text-on-surface-variant font-body text-body-md">Carregando decks...</p>
          </div>
        )}

        {/* Decks Grid */}
        {!loading && (
          <>
            {filteredDecks.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md lg:gap-gutter-lg items-stretch">
                {filteredDecks.map((deck) => {
                  const isExtraDeckCard = (type?: string) =>
                    !!type && (type.includes('Fusion') || type.includes('Synchro') || type.includes('Xyz') || type.includes('XYZ') || type.includes('Link'))
                  const mainDeckCount = deck.cards?.reduce(
                    (sum, c) => sum + (isExtraDeckCard(c.type) ? 0 : (c.quantity || 1)),
                    0
                  ) || 0

                  return (
                    <button
                      key={deck.id}
                      onClick={() => onNavigateToDeck(deck.id)}
                      className="deck-card h-full rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex items-center gap-gutter-md lg:gap-gutter-lg hover:border-primary transition-colors duration-state-change text-left"
                    >
                      <div className="w-14 h-20 lg:w-16 lg:h-24 rounded-sm shrink-0 border border-outline-variant bg-surface-container-low flex items-center justify-center overflow-hidden">
                        <CardImage
                          src={deck.cards?.[0]?.image_url}
                          alt={deck.name}
                          className="w-full h-full object-cover"
                          iconClassName="text-3xl"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                        <div className="flex items-start justify-between gap-gutter-sm">
                          <h2 className="font-headline text-title-lg text-on-surface">{deck.name}</h2>
                          <span className="px-gutter-sm py-gutter-xs rounded-full text-label-sm shrink-0 font-body bg-secondary-container text-on-secondary-container tabular-nums">
                            {mainDeckCount} cartas
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-gutter-sm">
                          <span className="text-label-md text-on-surface-variant font-body">{deck.description || 'Formato não definido'}</span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="text-center py-gutter-xl">
                <p className="text-on-surface-variant font-body text-body-md">
                  {searchQuery || filterStatus !== 'all' ? 'Nenhum deck encontrado para essa busca.' : 'Nenhum deck criado ainda.'}
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
