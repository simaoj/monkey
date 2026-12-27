import { FormEvent, useEffect, useState } from 'react'
import { api } from '../api'

interface SetFormPageProps {
  setCode: string | null
  onCancel: () => void
  onSaved: (setCode: string) => void
}

export function SetFormPage({ setCode, onCancel, onSaved }: SetFormPageProps) {
  const editing = setCode !== null
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [targetCount, setTargetCount] = useState(0)
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!setCode) return
    api.getSets()
      .then((items) => {
        const item = items.find((candidate) => candidate.set_code === setCode)
        if (!item) throw new Error('Set não encontrado.')
        setName(item.name || item.set_code)
        setDescription(item.description || '')
        setTargetCount(item.target_count || item.card_count || 0)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar o set.'))
      .finally(() => setLoading(false))
  }, [setCode])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Informe o nome do set.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const saved = setCode
        ? await api.updateSet(setCode, setCode, name.trim(), description.trim(), targetCount)
        : await api.createSet(name.trim(), description.trim(), targetCount)
      onSaved(saved.set_code)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o set.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-md lg:py-gutter-lg flex items-center gap-gutter-md">
        <button type="button" onClick={onCancel} aria-label="Cancelar" className="w-10 h-10 rounded-md border border-outline-variant bg-surface-container-lowest flex items-center justify-center">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <h1 className="font-headline text-title-lg lg:text-headline-lg">{editing ? 'Editar set' : 'Criar set'}</h1>
          <p className="text-label-sm lg:text-body-md text-on-surface-variant">Organize uma coleção física e defina sua meta.</p>
        </div>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-3xl w-full">
        <form onSubmit={handleSubmit} className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md">Nome do set</span>
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={120} placeholder="Ex.: Rarity Collection I" className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary" />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md">Meta de cartas</span>
            <input type="number" min="0" max="9999" value={targetCount} onChange={(event) => setTargetCount(Number(event.target.value))} className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary" />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md">Descrição</span>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={400} rows={4} placeholder="Idioma, edição ou observações do fichário." className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md text-on-surface focus:border-primary focus:ring-primary resize-y" />
          </label>
          {error && <p className="rounded-md bg-error-container p-gutter-md text-on-error-container">{error}</p>}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-gutter-sm">
            <button type="button" onClick={onCancel} className="px-gutter-lg py-gutter-md rounded-md border border-outline-variant bg-surface-container-low text-label-lg">Cancelar</button>
            <button type="submit" disabled={saving || loading} className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-40">{saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Criar set'}</button>
          </div>
        </form>
      </main>
    </div>
  )
}
