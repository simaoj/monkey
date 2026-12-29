import { FormEvent, useState } from 'react'
import { api, User } from '../api'
import { InstallApp } from '../components/InstallApp'

interface ProfilePageProps {
  user: User
  onSaved: (user: User) => void
  onBack: () => void
  onSignOut: () => void
}

export function ProfilePage({ user, onSaved, onBack, onSignOut }: ProfilePageProps) {
  const [displayName, setDisplayName] = useState(user.displayName)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      const updated = await api.updateDisplayName(displayName)
      setDisplayName(updated.displayName)
      onSaved(updated)
      setSaved(true)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível salvar seu nome.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-lg flex items-center gap-gutter-md">
        <button type="button" onClick={onBack} aria-label="Voltar" className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="font-headline text-headline-lg text-on-surface">Meu perfil</h1>
      </header>
      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-3xl w-full flex flex-col gap-gutter-lg">
        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Como você quer ser chamado?</h2>
          <p className="text-body-md text-on-surface-variant">
            Esse nome aparece no menu e nas coleções compartilhadas. Seu e-mail e dados de acesso não mudam.
          </p>
          <form onSubmit={save} className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-gutter-xs">
              <span className="text-label-md text-on-surface">Nome de exibição</span>
              <input
                type="text"
                autoComplete="nickname"
                value={displayName}
                onChange={(event) => { setDisplayName(event.target.value); setSaved(false) }}
                maxLength={60}
                className="w-full rounded-md border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-on-surface focus:border-primary focus:outline-none"
              />
              <span className="text-label-sm text-on-surface-variant">
                Deixe em branco para usar seu nome do cadastro sem “Endereço pessoal de”.
              </span>
            </label>
            {error && <p role="alert" className="rounded-md bg-error-container p-gutter-md text-on-error-container">{error}</p>}
            {saved && <p role="status" className="text-label-md text-on-surface-variant">Nome atualizado.</p>}
            <button type="submit" disabled={saving} className="self-start px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-60">
              {saving ? 'Salvando...' : 'Salvar nome'}
            </button>
          </form>
        </section>
        <InstallApp />
        <div>
          <p className="text-label-md text-on-surface-variant mb-gutter-sm">Conta: {user.email}</p>
          <button type="button" onClick={onSignOut} className="px-gutter-lg py-gutter-sm rounded-md border border-outline-variant text-label-lg">
            Sair da conta
          </button>
        </div>
      </main>
    </div>
  )
}
