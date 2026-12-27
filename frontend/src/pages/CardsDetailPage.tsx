import { useState, useEffect } from 'react'
import { api, Card } from '../api'
import { CardImage } from '../components/CardImage'

interface CardsDetailPageProps {
  onCardClick?: (cardId: number) => void
}

export function CardsDetailPage({ onCardClick }: CardsDetailPageProps) {
  const [cards, setCards] = useState<Card[]>([])
  const [filteredCards, setFilteredCards] = useState<Card[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [selectedAttribute, setSelectedAttribute] = useState('')
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<any>(null)

  useEffect(() => {
    const loadCollection = async () => {
      try {
        const [collectionCards, collectionStats] = await Promise.all([
          api.getCollection(),
          api.getCollectionStats(),
        ])
        setCards(collectionCards)
        setFilteredCards(collectionCards)
        setStats(collectionStats)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load collection')
      } finally {
        setLoading(false)
      }
    }

    loadCollection()
  }, [])

  useEffect(() => {
    let filtered = cards

    if (searchQuery) {
      filtered = filtered.filter((card) =>
        card.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (selectedType) {
      filtered = filtered.filter((card) => card.type === selectedType)
    }

    if (selectedAttribute) {
      filtered = filtered.filter((card) => card.attribute === selectedAttribute)
    }

    setFilteredCards(filtered)
  }, [searchQuery, selectedType, selectedAttribute, cards])

  const types = Array.from(new Set(cards.map((c) => c.type))).sort()
  const attributes = Array.from(new Set(cards.map((c) => c.attribute).filter(Boolean))).sort()

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Header */}
      <header className="bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-lg">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-lg text-on-surface">Coleção de Cartas</h1>
          <p className="text-body-md text-on-surface-variant">Visualize e gerencie todas as cartas da sua coleção.</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-6xl w-full flex flex-col gap-gutter-xl">
        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <StatCard label="Total de Cartas" value={stats.total} />
            <StatCard label="Tipos de Cartas" value={stats.byType?.length || 0} />
            <StatCard label="Atributos" value={stats.byAttribute?.length || 0} />
          </div>
        )}

        {/* Search & Filter */}
        <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg text-on-surface flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined">search</span>
            Buscar e Filtrar
          </h2>

          <form onSubmit={(e) => e.preventDefault()} className="space-y-gutter-md">
            <input
              type="search"
              placeholder="Buscar por nome da carta..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full border border-outline-variant rounded-md px-gutter-md py-gutter-sm bg-surface text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary font-body text-body-md"
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="border border-outline-variant rounded-md px-gutter-md py-gutter-sm bg-surface text-on-surface focus:border-primary focus:ring-1 focus:ring-primary font-body text-body-md"
              >
                <option value="">Todos os Tipos</option>
                {types.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                value={selectedAttribute}
                onChange={(e) => setSelectedAttribute(e.target.value)}
                className="border border-outline-variant rounded-md px-gutter-md py-gutter-sm bg-surface text-on-surface focus:border-primary focus:ring-1 focus:ring-primary font-body text-body-md"
              >
                <option value="">Todos os Atributos</option>
                {attributes.map((attr) => (
                  <option key={attr} value={attr}>
                    {attr}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-label-md text-on-surface-variant font-body">
              Exibindo {filteredCards.length} de {cards.length} cartas
            </p>
          </form>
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
            <p className="text-on-surface-variant font-body text-body-md">Carregando cartas...</p>
          </div>
        )}

        {!loading && filteredCards.length > 0 && (
          <div className="flex items-center justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-title-lg text-on-surface">Cartas encontradas</h2>
              <p className="text-label-sm text-on-surface-variant">Escolha como visualizar sua coleção.</p>
            </div>
            <div className="flex items-center rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-xs" role="group" aria-label="Modo de visualização">
              <button
                type="button"
                aria-pressed={viewMode === 'cards'}
                onClick={() => setViewMode('cards')}
                className={`h-9 px-gutter-md rounded-sm inline-flex items-center gap-gutter-xs text-label-md ${
                  viewMode === 'cards' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-lg">grid_view</span>
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`h-9 px-gutter-md rounded-sm inline-flex items-center gap-gutter-xs text-label-md ${
                  viewMode === 'table' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-lg">table_rows</span>
                <span className="hidden sm:inline">Tabela</span>
              </button>
            </div>
          </div>
        )}

        {/* Cards and table views */}
        {!loading && (
          <>
            {filteredCards.length > 0 ? (
              viewMode === 'cards' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-gutter-md">
                  {filteredCards.map((card) => {
                    const editionCount = card.editions?.length ?? 0
                    return (
                      <button
                        key={card.id}
                        onClick={() => onCardClick?.(card.id)}
                        className="rounded-md bg-surface-container-lowest border border-outline-variant overflow-hidden hover:bg-surface-container-low transition-colors text-left flex flex-col"
                      >
                        <div className="relative aspect-[59/86] bg-surface-container-low">
                          <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" iconClassName="text-3xl" />
                          <span className="absolute top-gutter-xs right-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-sm tabular-nums font-semibold">
                            {card.total_quantity ?? card.quantity ?? 1}x
                          </span>
                        </div>
                        <div className="p-gutter-sm flex flex-col gap-gutter-xs min-w-0">
                          <h3 className="font-headline text-label-lg text-on-surface truncate">{card.name}</h3>
                          <p className="text-label-sm text-on-surface-variant truncate">{card.type}</p>
                          {editionCount > 1 && (
                            <p className="text-label-sm text-on-surface-variant">{editionCount} edições</p>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-md border border-outline-variant bg-surface-container-lowest overflow-x-auto">
                  <table className="w-full min-w-[840px] border-collapse text-left">
                    <thead className="bg-surface-container-low">
                      <tr className="border-b border-outline-variant">
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">Carta</th>
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">Tipo</th>
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">Raça</th>
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">Atributo</th>
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant">ATK / DEF</th>
                        <th scope="col" className="px-gutter-md py-gutter-sm text-label-sm text-on-surface-variant text-center">Qtd.</th>
                        <th scope="col" className="w-12"><span className="sr-only">Ações</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCards.map((card) => (
                        <tr key={card.id} className="border-b border-outline-variant last:border-b-0 hover:bg-surface-container-low">
                          <td className="px-gutter-md py-gutter-sm">
                            <button type="button" onClick={() => onCardClick?.(card.id)} className="flex items-center gap-gutter-sm min-w-0 text-left">
                              <span className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
                                <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
                              </span>
                              <span className="font-headline text-label-lg text-on-surface max-w-52 truncate">{card.name}</span>
                            </button>
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-body-md text-on-surface-variant">{card.type}</td>
                          <td className="px-gutter-md py-gutter-sm text-body-md text-on-surface-variant">{card.race || 'N/D'}</td>
                          <td className="px-gutter-md py-gutter-sm text-label-md text-primary">{card.attribute || 'N/D'}</td>
                          <td className="px-gutter-md py-gutter-sm text-body-md text-on-surface-variant tabular-nums">
                            {card.attack != null || card.defense != null ? `${card.attack ?? 'N/D'} / ${card.defense ?? 'N/D'}` : 'N/D'}
                          </td>
                          <td className="px-gutter-md py-gutter-sm text-center text-body-md text-on-surface tabular-nums">{card.total_quantity ?? card.quantity ?? 1}</td>
                          <td className="pr-gutter-sm">
                            <button type="button" onClick={() => onCardClick?.(card.id)} aria-label={`Ver detalhes de ${card.name}`} className="w-9 h-9 rounded-md text-on-surface-variant hover:bg-surface-container flex items-center justify-center">
                              <span className="material-symbols-outlined">chevron_right</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="text-center py-gutter-xl">
                <p className="text-on-surface-variant font-body text-body-md">Nenhuma carta encontrada</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg">
      <p className="text-label-md text-on-surface-variant font-body mb-gutter-sm">{label}</p>
      <p className="text-display-lg-mobile lg:text-display-lg text-primary font-headline font-bold tabular-nums">
        {value}
      </p>
    </div>
  )
}
