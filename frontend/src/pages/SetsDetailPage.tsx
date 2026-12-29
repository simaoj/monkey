import { useEffect, useState } from 'react'
import { api, Card, CardSet } from '../api'
import { CardImage } from '../components/CardImage'

interface SetsDetailPageProps {
  initialSetCode?: string | null
  onCardClick?: (cardId: number) => void
  onNavigateToScanner?: (setCode?: string) => void
  onCreate: () => void
  onEdit: (setCode: string) => void
  onAddCards: (setCode: string) => void
}

export function SetsDetailPage({ initialSetCode, onCardClick, onNavigateToScanner, onCreate, onEdit, onAddCards }: SetsDetailPageProps) {
  const [sets, setSets] = useState<CardSet[]>([])
  const [selectedSet, setSelectedSet] = useState<CardSet | null>(null)
  const [cards, setCards] = useState<Card[]>([])
  const [loadingSets, setLoadingSets] = useState(true)
  const [loadingCards, setLoadingCards] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards')
  const [setsSearchQuery, setSetsSearchQuery] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedType, setSelectedType] = useState('')
  const [selectedAttribute, setSelectedAttribute] = useState('')

  useEffect(() => {
    api.getSets()
      .then((items) => {
        setSets(items)
        if (initialSetCode) {
          const match = items.find((item) => item.set_code === initialSetCode) ?? null
          setSelectedSet(match)
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar os sets.'))
      .finally(() => setLoadingSets(false))
  }, [initialSetCode])

  useEffect(() => {
    if (!selectedSet) {
      setCards([])
      return
    }
    setLoadingCards(true)
    setSearchQuery('')
    setSelectedType('')
    setSelectedAttribute('')
    api.getSet(selectedSet.set_code)
      .then(setCards)
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar as cartas.'))
      .finally(() => setLoadingCards(false))
  }, [selectedSet])

  const filteredCards = cards.filter((card) => {
    if (searchQuery && !card.name.toLowerCase().includes(searchQuery.toLowerCase())) return false
    if (selectedType && card.type !== selectedType) return false
    if (selectedAttribute && card.attribute !== selectedAttribute) return false
    return true
  })

  const types = Array.from(new Set(cards.map((c) => c.type).filter(Boolean))).sort() as string[]
  const attributes = Array.from(new Set(cards.map((c) => c.attribute).filter(Boolean))).sort() as string[]

  const filteredSets = setsSearchQuery
    ? sets.filter((set) => set.name.toLowerCase().includes(setsSearchQuery.toLowerCase()))
    : sets

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="min-w-0 flex items-center gap-gutter-sm">
          {selectedSet && (
            <button
              type="button"
              aria-label="Voltar para lista de sets"
              onClick={() => setSelectedSet(null)}
              className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center shrink-0"
            >
              <span className="material-symbols-outlined">arrow_back</span>
            </button>
          )}
          <div className="min-w-0">
            <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-surface truncate">
              {selectedSet?.name ?? 'Sets'}
            </h1>
            <p className="text-label-sm lg:text-body-md text-on-surface-variant">
              {selectedSet
                ? `${selectedSet.card_count} cartas catalogadas`
                : `${sets.length} ${sets.length === 1 ? 'set' : 'sets'} na coleção`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {selectedSet && (
            <button type="button" aria-label="Adicionar cartas da coleção ao set" onClick={() => onAddCards(selectedSet.set_code)} className="w-10 h-10 lg:w-auto lg:h-auto lg:px-gutter-lg lg:py-gutter-md rounded-md bg-primary text-on-primary flex items-center justify-center gap-gutter-sm">
              <span className="material-symbols-outlined">library_add</span>
              <span className="hidden lg:inline text-label-lg">Adicionar cartas</span>
            </button>
          )}
          {selectedSet && (
            <button type="button" aria-label="Editar set" onClick={() => onEdit(selectedSet.set_code)} className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
              <span className="material-symbols-outlined">edit</span>
            </button>
          )}
          <button type="button" aria-label="Criar set" onClick={onCreate} className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
            <span className="material-symbols-outlined">add</span>
          </button>
          <button type="button" aria-label="Escanear carta do set" onClick={() => onNavigateToScanner?.(selectedSet?.set_code)} className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
            <span className="material-symbols-outlined">photo_camera</span>
          </button>
        </div>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl w-full flex flex-col gap-gutter-lg">
        {error && (
          <div className="rounded-md bg-error-container p-gutter-lg text-on-error-container">{error}</div>
        )}

        {!selectedSet && (
          <>
            {loadingSets ? (
              <p className="py-gutter-xl text-center text-on-surface-variant">Carregando sets...</p>
            ) : sets.length === 0 ? (
              <div className="rounded-md border border-dashed border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                <span className="material-symbols-outlined text-5xl text-on-surface-variant">inventory_2</span>
                <p className="text-body-md text-on-surface-variant">
                  Nenhum set ainda. Crie um para agrupar hand traps, arquétipos ou qualquer recorte da sua coleção.
                </p>
                <button
                  type="button"
                  onClick={onCreate}
                  className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg inline-flex items-center gap-gutter-sm"
                >
                  <span className="material-symbols-outlined">add</span>
                  Criar primeiro set
                </button>
              </div>
            ) : (
              <>
                <form
                  onSubmit={(e) => e.preventDefault()}
                  role="search"
                  className="w-full max-w-md flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant rounded-md px-gutter-md py-gutter-sm focus-within:border-primary focus-within:ring-1 focus-within:ring-primary"
                >
                  <span className="material-symbols-outlined text-outline">search</span>
                  <input
                    type="search"
                    aria-label="Buscar sets por nome"
                    placeholder="Buscar sets por nome..."
                    value={setsSearchQuery}
                    onChange={(e) => setSetsSearchQuery(e.target.value)}
                    className="w-full border-0 bg-transparent p-0 text-body-md text-on-surface placeholder:text-outline focus:ring-0 focus:outline-none"
                  />
                </form>

                {filteredSets.length > 0 ? (
                  <section
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-gutter-md"
                    aria-label="Sets da coleção"
                  >
                    {filteredSets.map((set) => (
                      <SetTile
                        key={set.set_code}
                        set={set}
                        onOpen={() => setSelectedSet(set)}
                        onAddCards={() => onAddCards(set.set_code)}
                      />
                    ))}
                  </section>
                ) : (
                  <div className="text-center py-gutter-xl">
                    <p className="text-on-surface-variant font-body text-body-md">Nenhum set encontrado para essa busca.</p>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {selectedSet && (
          <>
            {loadingCards ? (
              <p className="py-gutter-xl text-center text-on-surface-variant">Carregando cartas...</p>
            ) : cards.length === 0 ? (
              <div className="rounded-md border border-dashed border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                <p className="text-body-md text-on-surface-variant">Nenhuma carta catalogada neste set.</p>
                <button
                  type="button"
                  onClick={() => onAddCards(selectedSet.set_code)}
                  className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg inline-flex items-center gap-gutter-sm"
                >
                  <span className="material-symbols-outlined">library_add</span>
                  Adicionar cartas
                </button>
              </div>
            ) : (
              <>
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
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                      <select
                        value={selectedAttribute}
                        onChange={(e) => setSelectedAttribute(e.target.value)}
                        className="border border-outline-variant rounded-md px-gutter-md py-gutter-sm bg-surface text-on-surface focus:border-primary focus:ring-1 focus:ring-primary font-body text-body-md"
                      >
                        <option value="">Todos os Atributos</option>
                        {attributes.map((attr) => (
                          <option key={attr} value={attr}>{attr}</option>
                        ))}
                      </select>
                    </div>
                    <p className="text-label-md text-on-surface-variant font-body">
                      Exibindo {filteredCards.length} de {cards.length} cartas
                    </p>
                  </form>
                </div>

                <div className="flex items-center justify-between gap-gutter-md">
                  <div>
                    <h2 className="font-headline text-title-lg text-on-surface">Cartas do set</h2>
                    <p className="text-label-sm text-on-surface-variant">Escolha como visualizar o conteúdo.</p>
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

                {filteredCards.length === 0 ? (
                  <div className="text-center py-gutter-xl">
                    <p className="text-on-surface-variant font-body text-body-md">Nenhuma carta encontrada</p>
                  </div>
                ) : viewMode === 'cards' ? (
                  <section
                    className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-gutter-md"
                    aria-label={`Cartas do set ${selectedSet.name}`}
                  >
                    {filteredCards.map((card) => (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => onCardClick?.(card.id)}
                        className="rounded-md bg-surface-container-lowest border border-outline-variant overflow-hidden hover:border-primary transition-colors duration-state-change text-left flex flex-col"
                      >
                        <div className="relative aspect-[59/86] bg-surface-container-low">
                          <CardImage
                            src={card.image_url}
                            alt={card.name}
                            className="w-full h-full object-cover"
                            iconClassName="text-3xl"
                          />
                          {card.quantity != null && card.quantity > 1 && (
                            <span className="absolute top-gutter-xs right-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-sm tabular-nums font-semibold">
                              {card.quantity}x
                            </span>
                          )}
                        </div>
                        <div className="p-gutter-sm flex flex-col gap-gutter-xs min-w-0">
                          <h3 className="font-headline text-label-lg text-on-surface truncate">{card.name}</h3>
                          <p className="text-label-sm text-on-surface-variant truncate">
                            {card.race || card.type || '—'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </section>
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
                            <td className="px-gutter-md py-gutter-sm text-center text-body-md text-on-surface tabular-nums">{card.quantity ?? 1}</td>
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
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function SetTile({ set, onOpen, onAddCards }: { set: CardSet; onOpen: () => void; onAddCards: () => void }) {
  const preview = set.preview_cards ?? []
  const slots = [preview[0], preview[1], preview[2], preview[3]]

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group rounded-md bg-surface-container-lowest border border-outline-variant overflow-hidden hover:border-primary transition-colors duration-state-change text-left flex flex-col"
    >
      <div className="aspect-square grid grid-cols-2 grid-rows-2 gap-px bg-outline-variant">
        {slots.map((card, idx) => (
          <div key={idx} className="bg-surface-container-low overflow-hidden flex items-center justify-center">
            {card ? (
              <CardImage
                src={card.image_url ?? undefined}
                alt={card.name}
                className="w-full h-full object-cover"
                iconClassName="text-2xl"
              />
            ) : (
              <span className="material-symbols-outlined text-3xl text-on-surface-variant/40">
                hide_image
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="p-gutter-md flex items-start justify-between gap-gutter-sm">
        <div className="min-w-0 flex-1">
          <h2 className="font-headline text-title-md text-on-surface truncate">{set.name}</h2>
          <p className="text-label-sm text-on-surface-variant">
            {set.card_count} {set.card_count === 1 ? 'carta' : 'cartas'}
          </p>
        </div>
        <span
          role="button"
          tabIndex={0}
          aria-label={`Adicionar cartas ao set ${set.name}`}
          onClick={(e) => { e.stopPropagation(); onAddCards() }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              onAddCards()
            }
          }}
          className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 hover:bg-primary hover:text-on-primary transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">library_add</span>
        </span>
      </div>
    </button>
  )
}
