import { FormEvent, useEffect, useState } from 'react'
import { api, Deck } from '../api'
import { CardImage } from '../components/CardImage'

interface DeckFormPageProps {
  deckId: number | null
  onCancel: () => void
  onSaved: (deckId: number) => void
}

const DECK_FORMATS = [
  'Standard',
  'Traditional',
  'Goat Format',
  'Edison Format',
  'HAT Format',
  'Time Wizard',
  'Domain',
  'Speed Duel',
  'Rush Duel',
]

export function DeckFormPage({ deckId, onCancel, onSaved }: DeckFormPageProps) {
  const editing = deckId !== null
  const [deck, setDeck] = useState<Deck | null>(null)
  const [name, setName] = useState('')
  const [format, setFormat] = useState<string>(DECK_FORMATS[0])
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!deckId) return
    api.getDeck(deckId)
      .then((item) => {
        setDeck(item)
        setName(item.name)
        setFormat(item.description?.trim() || DECK_FORMATS[0])
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar o deck.'))
      .finally(() => setLoading(false))
  }, [deckId])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Informe um nome para o deck.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const saved = deckId
        ? await api.updateDeck(deckId, name.trim(), format)
        : await api.createDeck(name.trim(), format)
      onSaved(saved.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o deck.')
    } finally {
      setSaving(false)
    }
  }

  const removeCard = async (cardId: number) => {
    if (!deckId) return
    try {
      const updated = await api.removeCardFromDeck(deckId, cardId)
      setDeck(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível remover a carta.')
    }
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center gap-gutter-md">
        <button type="button" onClick={onCancel} aria-label="Cancelar" className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <h1 className="font-headline text-title-lg lg:text-headline-lg">{editing ? 'Editar deck' : 'Criar deck'}</h1>
          <p className="text-label-sm lg:text-body-md text-on-surface-variant">{editing ? 'Atualize os dados e a lista atual.' : 'Comece uma nova lista competitiva.'}</p>
        </div>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-4xl w-full flex flex-col gap-gutter-xl">
        <form onSubmit={handleSubmit} className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <div>
            <h2 className="font-headline text-title-lg">Identificação</h2>
            <p className="text-body-md text-on-surface-variant">Use um nome curto e escolha o formato jogado pela lista.</p>
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md">Nome do deck</span>
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ex.: Cyber Dragon competitivo" className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary" />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md">Formato</span>
            <select value={format} onChange={(event) => setFormat(event.target.value)} className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary">
              {DECK_FORMATS.map((option) => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </label>
          {error && <p className="rounded-md bg-error-container p-gutter-md text-on-error-container">{error}</p>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm">
            <button type="button" onClick={onCancel} className="px-gutter-lg py-gutter-md rounded-md border border-outline-variant bg-surface-container-low text-label-lg">Cancelar</button>
            <button type="submit" disabled={saving || loading} className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-40">{saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar deck'}</button>
          </div>
        </form>

        {editing && deck && (
          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-title-lg">Cartas do deck</h2>
                <p className="text-body-md text-on-surface-variant">{deck.cards.length} cartas cadastradas</p>
              </div>
            </div>
            {deck.cards.length ? deck.cards.map((card) => (
              <div key={card.id} className="rounded-md bg-surface-container-low p-gutter-sm flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-sm min-w-0">
                  <div className="w-9 h-12 rounded-sm overflow-hidden bg-surface-container shrink-0">
                    <CardImage src={card.image_url} alt={card.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-label-lg truncate">{card.name}</p>
                    <p className="text-label-sm text-on-surface-variant">{card.quantity} cópia(s)</p>
                  </div>
                </div>
                <button type="button" onClick={() => removeCard(card.id)} aria-label={`Remover ${card.name}`} className="w-9 h-9 rounded-md border border-outline-variant text-error flex items-center justify-center hover:bg-error-container">
                  <span className="material-symbols-outlined">delete</span>
                </button>
              </div>
            )) : <p className="py-gutter-lg text-center text-on-surface-variant">Nenhuma carta adicionada ao deck.</p>}
          </section>
        )}
      </main>
    </div>
  )
}
