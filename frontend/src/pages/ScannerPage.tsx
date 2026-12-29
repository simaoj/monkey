import { useEffect, useRef, useState } from 'react'
import { api, Card, Deck, CardSet } from '../api'
import { resolveCardImageUrl } from '../components/CardImage'
import { SearchableSelect } from '../components/SearchableSelect'

type TargetState = 'idle' | 'saving' | 'saved' | 'error'

interface Recognition {
  recognized: {
    name?: string
    passcode?: string
    setCode?: string
    nameConfidence?: number
  }
  resolved: Card | null
  confidence?: number
}

interface ScannerPageProps {
  onCardScanned: (result: unknown) => void
  deckId?: number | null
  setCode?: string | null
}

const isExtraDeckCard = (type?: string) =>
  !!type && (type.includes('Fusion') || type.includes('Synchro') || type.includes('Xyz') || type.includes('XYZ') || type.includes('Link'))

export function ScannerPage({ onCardScanned, deckId, setCode }: ScannerPageProps) {
  const [recognition, setRecognition] = useState<Recognition | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cardImageFailed, setCardImageFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedQuantity, setSavedQuantity] = useState<number | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [selectedEdition, setSelectedEdition] = useState<string>('')
  const [quantity, setQuantity] = useState(1)

  const [decks, setDecks] = useState<Deck[]>([])
  const [sets, setSets] = useState<CardSet[]>([])
  const [addToDeck, setAddToDeck] = useState<boolean>(!!deckId)
  const [addToSet, setAddToSet] = useState<boolean>(!!setCode)
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(deckId ?? null)
  const [selectedSetCode, setSelectedSetCode] = useState<string | null>(setCode ?? null)
  const [deckQuantity, setDeckQuantity] = useState(1)
  const [setQuantityValue, setSetQuantityValue] = useState(1)

  const [deckSaveState, setDeckSaveState] = useState<TargetState>('idle')
  const [deckSaveError, setDeckSaveError] = useState<string | null>(null)
  const [deckSavedTotal, setDeckSavedTotal] = useState<number | null>(null)
  const [cardSetSaveState, setCardSetSaveState] = useState<TargetState>('idle')
  const [cardSetSaveError, setCardSetSaveError] = useState<string | null>(null)
  const [cardSetSavedTotal, setCardSetSavedTotal] = useState<number | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  const card = recognition?.resolved
  const recognizedName = card?.name || recognition?.recognized.name
  const confidence = recognition?.confidence ?? recognition?.recognized.nameConfidence
  const cardPreview = cardImageFailed || !card?.image_url ? preview : resolveCardImageUrl(card.image_url)
  const editionOptions = card?.printings || []

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  useEffect(() => {
    if (!selectedEdition && editionOptions.length > 0) {
      setSelectedEdition(`${editionOptions[0].set_code}|${editionOptions[0].rarity || ''}`)
    }
  }, [card, selectedEdition])

  useEffect(() => {
    api.getDecks().then(setDecks).catch(() => setDecks([]))
    api.getSets().then(setSets).catch(() => setSets([]))
  }, [])

  const selectedDeck = decks.find((d) => d.id === selectedDeckId) || null
  const selectedSet = sets.find((s) => (s.code || s.set_code) === selectedSetCode) || null

  const handleSaveToDeck = async () => {
    if (!card || !selectedDeckId) return
    const section = isExtraDeckCard(card.type) ? 'extra' : 'main'
    setDeckSaveState('saving')
    setDeckSaveError(null)
    try {
      const updated = await api.addCardToDeck(selectedDeckId, card.id, deckQuantity, section)
      const saved = updated.cards?.find((c) => c.id === card.id)?.quantity ?? deckQuantity
      setDeckSavedTotal(saved)
      setDeckSaveState('saved')
    } catch (err) {
      setDeckSaveState('error')
      setDeckSaveError(err instanceof Error ? err.message : 'Não foi possível adicionar ao deck.')
    }
  }

  const handleSaveToSet = async () => {
    if (!card || !selectedSetCode) return
    setCardSetSaveState('saving')
    setCardSetSaveError(null)
    try {
      const result = await api.addCardToSet(selectedSetCode, card.id, setQuantityValue)
      const saved = result?.cards?.find?.((c: Card & { quantity?: number }) => c.id === card.id)?.quantity ?? setQuantityValue
      setCardSetSavedTotal(saved)
      setCardSetSaveState('saved')
    } catch (err) {
      setCardSetSaveState('error')
      setCardSetSaveError(err instanceof Error ? err.message : 'Não foi possível adicionar ao set.')
    }
  }

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Selecione uma imagem válida.')
      return
    }
    if (preview) URL.revokeObjectURL(preview)
    setPreview(URL.createObjectURL(file))
    setLoading(true)
    setError(null)
    setRecognition(null)
    setCardImageFailed(false)
    setSavedQuantity(null)
    setSaveError(null)
    setSelectedEdition('')
    setQuantity(1)
    setDeckSaveState('idle')
    setDeckSaveError(null)
    setDeckSavedTotal(null)
    setDeckQuantity(1)
    setCardSetSaveState('idle')
    setCardSetSaveError(null)
    setCardSetSavedTotal(null)
    setSetQuantityValue(1)

    try {
      const formData = new FormData()
      formData.append('image', file)
      const response = await fetch('/api/cards/recognize', { method: 'POST', body: formData })
      if (!response.ok) throw new Error('Não foi possível reconhecer a carta.')
      const payload = await response.json()
      const result = payload.results?.[0] ?? null
      setRecognition(result)
      if (!result) {
        setError('Nenhuma carta foi reconhecida nesta imagem.')
      }
      onCardScanned(payload)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao processar a imagem.')
    } finally {
      setLoading(false)
    }
  }

  const handleSaveToCollection = async () => {
    if (!card) return
    setSaving(true)
    setSaveError(null)
    try {
      const [editionSetCode, rarity] = selectedEdition.split('|')
      const savedEdition = await api.addCardToCollection(
        card.id,
        quantity,
        editionSetCode || 'UNKNOWN',
        rarity || ''
      )
      setSavedQuantity(savedEdition.quantity)
      setQuantity(1)
      setSelectedEdition('')
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Não foi possível salvar a carta.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col bg-scanner-surface lg:bg-surface">
      <header className="bg-scanner-surface lg:bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center justify-between gap-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-title-lg lg:text-headline-lg text-on-scanner lg:text-on-surface">
            <span className="lg:hidden">Scanner de Cartas</span>
            <span className="hidden lg:inline">Reconhecimento por Câmera</span>
          </h1>
          <p className="text-label-sm lg:text-body-md text-on-surface-variant">
            Aponte para a carta ou envie uma foto. Marque os destinos abaixo para adicionar automaticamente a um deck e/ou set.
          </p>
        </div>
        <button
          type="button"
          aria-label="Selecionar imagem"
          onClick={() => fileInputRef.current?.click()}
          className="w-10 h-10 rounded-md bg-surface-container-high border border-outline flex items-center justify-center text-on-scanner lg:hidden"
        >
          <span className="material-symbols-outlined">add_a_photo</span>
        </button>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        <section
          onClick={() => fileInputRef.current?.click()}
          onDrop={(event) => {
            event.preventDefault()
            const file = event.dataTransfer.files[0]
            if (file) handleFileUpload(file)
          }}
          onDragOver={(event) => event.preventDefault()}
          className="lg:col-span-6 rounded-lg bg-scanner-surface p-gutter-lg flex flex-col gap-gutter-md cursor-pointer"
        >
          <div className="relative w-full aspect-[3/4] max-w-xs lg:max-w-none max-h-[520px] rounded-md overflow-hidden border-2 border-primary mx-auto bg-surface-container-low">
            {preview ? (
              <img src={preview} alt="Carta selecionada para reconhecimento" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center p-gutter-xl">
                <span className="material-symbols-outlined text-primary text-6xl mb-gutter-md">photo_camera</span>
                <p className="text-title-lg text-on-scanner">Toque para selecionar uma carta</p>
                <p className="text-body-md text-on-surface-variant">ou arraste a imagem para o visor</p>
              </div>
            )}
            <div className="absolute inset-4 lg:inset-6 border-2 border-dashed border-primary rounded-md pointer-events-none" />
            {(loading || recognition) && (
              <div className="absolute bottom-3 left-3 right-3 rounded-md bg-scanner-surface/90 px-gutter-md py-gutter-sm flex items-center justify-between">
                <span className="text-label-sm text-primary">{loading ? 'Reconhecendo...' : 'Carta identificada'}</span>
                {confidence != null && (
                  <span className="text-label-sm text-on-scanner tabular-nums">{Math.round(confidence * 100)}% precisão</span>
                )}
              </div>
            )}
          </div>
          <div className="hidden lg:flex items-center justify-between gap-gutter-sm text-on-scanner">
            <span className="text-label-md">Imagem local · OCR automático</span>
            <span className="text-label-sm text-primary">{loading ? 'Processando' : 'Pronto'}</span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) handleFileUpload(file)
            }}
          />
        </section>

        <section className="lg:col-span-6 rounded-t-xl lg:rounded-md bg-surface lg:bg-surface-container-lowest border border-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          {error && <p className="rounded-md bg-error-container p-gutter-md text-on-error-container">{error}</p>}

          <div className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-low p-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <label className="flex items-center gap-gutter-sm text-label-lg text-on-surface">
                <input
                  type="checkbox"
                  checked={addToDeck}
                  onChange={(e) => setAddToDeck(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                Adicionar a um deck
              </label>
              {addToDeck && (
                <SearchableSelect
                  options={decks.map((d) => ({ value: String(d.id), label: d.name }))}
                  value={selectedDeckId !== null ? String(selectedDeckId) : null}
                  onChange={(v) => setSelectedDeckId(Number(v))}
                  placeholder="Selecione um deck..."
                  ariaLabel="Buscar deck"
                />
              )}
              {addToDeck && (
                <div className="flex items-center gap-gutter-sm">
                  <div className="flex items-center rounded-md border border-outline-variant bg-surface-container-lowest">
                    <button
                      type="button"
                      aria-label="Diminuir quantidade"
                      onClick={() => setDeckQuantity((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 flex items-center justify-center text-on-surface hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined">remove</span>
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={deckQuantity}
                      onChange={(e) => setDeckQuantity(Math.max(1, Number(e.target.value) || 1))}
                      className="w-12 h-10 text-center bg-transparent text-on-surface tabular-nums focus:outline-none"
                      aria-label="Quantidade para o deck"
                    />
                    <button
                      type="button"
                      aria-label="Aumentar quantidade"
                      onClick={() => setDeckQuantity((q) => Math.min(99, q + 1))}
                      className="w-10 h-10 flex items-center justify-center text-on-surface hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined">add</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!card || !selectedDeckId || deckSaveState === 'saving'}
                    onClick={handleSaveToDeck}
                    className="flex-1 px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary text-label-md disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {deckSaveState === 'saving' ? 'Salvando...' : 'Salvar no deck'}
                  </button>
                </div>
              )}
              {card && addToDeck && selectedDeckId && deckSaveState !== 'idle' && (
                <p
                  className={`text-body-md ${
                    deckSaveState === 'error'
                      ? 'text-on-error-container'
                      : deckSaveState === 'saved'
                        ? 'text-on-primary-container'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {deckSaveState === 'saving' && `Adicionando ao deck "${selectedDeck?.name ?? ''}"...`}
                  {deckSaveState === 'saved' && `${deckSavedTotal ?? deckQuantity} cópia(s) no deck "${selectedDeck?.name ?? ''}" (${isExtraDeckCard(card.type) ? 'Extra Deck' : 'Main Deck'}).`}
                  {deckSaveState === 'error' && (deckSaveError || 'Falha ao adicionar ao deck.')}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <label className="flex items-center gap-gutter-sm text-label-lg text-on-surface">
                <input
                  type="checkbox"
                  checked={addToSet}
                  onChange={(e) => setAddToSet(e.target.checked)}
                  className="accent-primary w-4 h-4"
                />
                Adicionar a um set
              </label>
              {addToSet && (
                <SearchableSelect
                  options={sets.map((s) => ({ value: s.code || s.set_code, label: s.name || s.code || s.set_code }))}
                  value={selectedSetCode}
                  onChange={(v) => setSelectedSetCode(v)}
                  placeholder="Selecione um set..."
                  ariaLabel="Buscar set"
                />
              )}
              {addToSet && (
                <div className="flex items-center gap-gutter-sm">
                  <div className="flex items-center rounded-md border border-outline-variant bg-surface-container-lowest">
                    <button
                      type="button"
                      aria-label="Diminuir quantidade"
                      onClick={() => setSetQuantityValue((q) => Math.max(1, q - 1))}
                      className="w-10 h-10 flex items-center justify-center text-on-surface hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined">remove</span>
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="99"
                      value={setQuantityValue}
                      onChange={(e) => setSetQuantityValue(Math.max(1, Number(e.target.value) || 1))}
                      className="w-12 h-10 text-center bg-transparent text-on-surface tabular-nums focus:outline-none"
                      aria-label="Quantidade para o set"
                    />
                    <button
                      type="button"
                      aria-label="Aumentar quantidade"
                      onClick={() => setSetQuantityValue((q) => Math.min(99, q + 1))}
                      className="w-10 h-10 flex items-center justify-center text-on-surface hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined">add</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={!card || !selectedSetCode || cardSetSaveState === 'saving'}
                    onClick={handleSaveToSet}
                    className="flex-1 px-gutter-md py-gutter-sm rounded-md bg-primary text-on-primary text-label-md disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {cardSetSaveState === 'saving' ? 'Salvando...' : 'Salvar no set'}
                  </button>
                </div>
              )}
              {card && addToSet && selectedSetCode && cardSetSaveState !== 'idle' && (
                <p
                  className={`text-body-md ${
                    cardSetSaveState === 'error'
                      ? 'text-on-error-container'
                      : cardSetSaveState === 'saved'
                        ? 'text-on-primary-container'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {cardSetSaveState === 'saving' && `Adicionando ao set "${selectedSet?.name ?? selectedSetCode}"...`}
                  {cardSetSaveState === 'saved' && `${cardSetSavedTotal ?? setQuantityValue} cópia(s) no set "${selectedSet?.name ?? selectedSetCode}".`}
                  {cardSetSaveState === 'error' && (cardSetSaveError || 'Falha ao adicionar ao set.')}
                </p>
              )}
            </div>
          </div>

          {recognition && recognizedName ? (
            <>
              <div className="flex items-start gap-gutter-md">
                {cardPreview && (
                  <img
                    src={cardPreview}
                    alt={recognizedName}
                    onError={() => setCardImageFailed(true)}
                    className="w-12 h-16 lg:w-16 lg:h-24 object-cover rounded-sm shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="hidden lg:inline-block px-gutter-sm py-gutter-xs rounded-full bg-primary-container text-on-primary-container text-label-sm">
                    Carta identificada
                  </span>
                  <h2 className="font-headline text-title-lg lg:text-headline-md text-on-surface lg:mt-gutter-sm">{recognizedName}</h2>
                  <p className="text-body-md text-on-surface-variant">
                    {card
                      ? [card.type, card.attribute, card.level ? `Nível ${card.level}` : null, card.race].filter(Boolean).join(' · ')
                      : `Reconhecida pelo OCR${recognition.recognized.passcode ? ` · ID ${recognition.recognized.passcode}` : ''}`}
                  </p>
                </div>
              </div>

              {!card && (
                <p className="rounded-md border border-primary-container bg-surface-container-low p-gutter-md text-body-md text-on-surface-variant">
                  A carta foi reconhecida, mas os dados completos não foram encontrados no catálogo. Você ainda pode conferir o nome e o código identificados.
                </p>
              )}

              {editionOptions.length > 0 && (
                <div className="flex flex-col gap-gutter-sm">
                  <label className="text-label-lg text-on-surface">Edição e raridade</label>
                  <select
                    value={selectedEdition}
                    onChange={(e) => setSelectedEdition(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary"
                  >
                    {editionOptions.map((printing, idx) => (
                      <option key={idx} value={`${printing.set_code}|${printing.rarity || ''}`}>
                        {printing.set_code} {printing.rarity ? `(${printing.rarity})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-col gap-gutter-sm">
                <label className="text-label-lg text-on-surface">Quantidade</label>
                <input
                  type="number"
                  min="1"
                  max="9999"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary"
                />
              </div>

              <button
                type="button"
                disabled={!card || saving}
                onClick={handleSaveToCollection}
                className="w-full px-gutter-md py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {saving
                  ? 'Salvando...'
                  : savedQuantity
                    ? `Salva na coleção · ${savedQuantity} cópia(s)`
                    : 'Salvar somente na coleção'}
              </button>
              {saveError && (
                <p className="rounded-md bg-error-container p-gutter-md text-body-md text-on-error-container">{saveError}</p>
              )}

            </>
          ) : (
            <div className="py-gutter-xl text-center text-on-surface-variant">
              <span className="material-symbols-outlined text-4xl mb-gutter-sm">document_scanner</span>
              <p className="text-body-md">{loading ? 'Analisando nome, código e arte...' : 'A carta reconhecida aparecerá aqui para confirmação.'}</p>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
