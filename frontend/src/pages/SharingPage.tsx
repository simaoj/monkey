import { FormEvent, useEffect, useState } from 'react'
import { api, CollectionMember, SharedCollection } from '../api'

interface SharingPageProps {
  activeCollection: SharedCollection
  ownCollection: SharedCollection
  collections: SharedCollection[]
  inviteToken: string | null
  onAccepted: (ownerId: number) => void
  onSwitchCollection: (ownerId: number) => void
  onRenamed: (name: string) => void
  onBack: () => void
}

export function SharingPage({ activeCollection, ownCollection, collections, inviteToken, onAccepted, onSwitchCollection, onRenamed, onBack }: SharingPageProps) {
  const [members, setMembers] = useState<CollectionMember[]>([])
  const [inviteOwner, setInviteOwner] = useState<string | null>(null)
  const [inviteCollectionName, setInviteCollectionName] = useState<string | null>(null)
  const [link, setLink] = useState('')
  const [collectionName, setCollectionName] = useState(ownCollection.collectionName)
  const [nameSaved, setNameSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!inviteToken) return
    api.getCollectionInvite(inviteToken)
      .then((invite) => {
        setInviteOwner(invite.ownerName)
        setInviteCollectionName(invite.collectionName)
      })
      .catch((err) => setError(err?.response?.data?.error || 'Convite inválido ou expirado.'))
  }, [inviteToken])

  useEffect(() => {
    api.getCollectionMembers().then(setMembers).catch(() => setMembers([]))
  }, [])

  const createInvite = async () => {
    setBusy(true)
    setError(null)
    setCopied(false)
    try {
      const { token } = await api.createCollectionInvite()
      setLink(`${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(token)}`)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível gerar o convite.')
    } finally {
      setBusy(false)
    }
  }

  const acceptInvite = async () => {
    if (!inviteToken) return
    setBusy(true)
    setError(null)
    try {
      const ownerId = await api.acceptCollectionInvite(inviteToken)
      onAccepted(ownerId)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível aceitar o convite.')
    } finally {
      setBusy(false)
    }
  }

  const removeMember = async (memberId: number) => {
    setError(null)
    try {
      await api.removeCollectionMember(memberId)
      setMembers((current) => current.filter((member) => member.id !== memberId))
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível remover o membro.')
    }
  }

  const renameCollection = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNameSaved(false)
    try {
      const savedName = await api.renameMyCollection(collectionName.trim())
      setCollectionName(savedName)
      onRenamed(savedName)
      setNameSaved(true)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Não foi possível alterar o nome da coleção.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="bg-surface border-b border-outline-variant px-gutter-lg lg:px-gutter-xl py-gutter-lg flex items-center gap-gutter-md">
        <button type="button" onClick={onBack} aria-label="Voltar" className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center">
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Compartilhar coleção</h1>
          <p className="text-body-md text-on-surface-variant">Cartas, decks e sets no mesmo espaço.</p>
        </div>
      </header>

      <main className="flex-1 p-gutter-lg lg:p-gutter-xl max-w-3xl w-full flex flex-col gap-gutter-lg">
        {error && <p role="alert" className="rounded-md bg-error-container p-gutter-md text-on-error-container">{error}</p>}

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-lg">Minhas coleções</h2>
          <label className="flex flex-col gap-gutter-xs">
            <span className="text-label-md text-on-surface-variant">Escolha qual coleção usar</span>
            <select
              value={activeCollection.ownerId}
              onChange={(event) => onSwitchCollection(Number(event.target.value))}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-on-surface"
            >
              {collections.map((collection) => (
                <option key={collection.ownerId} value={collection.ownerId}>
                  {collection.collectionName}
                </option>
              ))}
            </select>
          </label>
        </section>

        {inviteToken && (
          <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-lg">Convite recebido</h2>
            <p className="text-body-md">
              {inviteOwner
                ? `${inviteOwner} convidou você para editar ${inviteCollectionName}. Você poderá adicionar e alterar cartas, decks e sets.`
                : 'Verificando convite...'}
            </p>
            {inviteOwner && (
              <button type="button" onClick={acceptInvite} disabled={busy} className="self-start px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-60">
                {busy ? 'Aceitando...' : 'Aceitar convite'}
              </button>
            )}
          </section>
        )}

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Coleção atual: {activeCollection.collectionName}</h2>
          <p className="text-body-md text-on-surface-variant">
            {activeCollection.isOwner
              ? 'Você é o dono deste espaço. Pessoas convidadas podem editar o conteúdo; apenas você pode gerenciar membros.'
              : `Você pode editar este espaço compartilhado por ${activeCollection.ownerName}. Sua coleção pessoal permanece separada.`}
          </p>
        </section>

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Nome da minha coleção</h2>
          <p className="text-body-md text-on-surface-variant">
            O nome aparece no seletor e para quem compartilha sua coleção. Seu nome de usuário não muda.
          </p>
          <form onSubmit={renameCollection} className="flex flex-col sm:flex-row gap-gutter-sm">
            <input
              type="text"
              aria-label="Nome da minha coleção"
              value={collectionName}
              onChange={(event) => { setCollectionName(event.target.value); setNameSaved(false) }}
              minLength={2}
              maxLength={80}
              required
              className="flex-1 min-w-0 rounded-md border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-on-surface focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || collectionName.trim() === ownCollection.collectionName}
              className="px-gutter-lg py-gutter-sm rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-60"
            >
              Salvar nome
            </button>
          </form>
          {nameSaved && <p role="status" className="text-label-md text-on-surface-variant">Nome atualizado.</p>}
        </section>

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Convidar para sua coleção</h2>
          <p className="text-body-md text-on-surface-variant">
            Gere um link de uso único, válido por 7 dias, para compartilhar {ownCollection.collectionName}.
            A outra pessoa precisa ter uma conta.
          </p>
          <button type="button" onClick={createInvite} disabled={busy} className="self-start px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-60">
            {busy ? 'Gerando...' : 'Gerar link de convite'}
          </button>
          {link && (
            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <input aria-label="Link de convite" readOnly value={link} className="flex-1 min-w-0 rounded-md border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-body-md" onFocus={(event) => event.target.select()} />
              <button type="button" onClick={async () => {
                try { await navigator.clipboard.writeText(link); setCopied(true) }
                catch { setError('Não foi possível copiar. Selecione e copie o link manualmente.') }
              }} className="px-gutter-lg py-gutter-sm rounded-md border border-outline-variant text-label-lg">
                {copied ? 'Copiado' : 'Copiar link'}
              </button>
            </div>
          )}
        </section>

        <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <h2 className="font-headline text-title-lg">Membros da sua coleção</h2>
          <div className="flex items-center justify-between gap-gutter-md py-gutter-sm border-b border-outline-variant">
            <div className="min-w-0">
              <p className="font-semibold break-words">{ownCollection.ownerName}</p>
              <p className="text-label-md text-on-surface-variant break-all">{ownCollection.ownerEmail}</p>
            </div>
            <span className="text-label-md text-on-surface-variant shrink-0">Dono</span>
          </div>
          {members.length === 0 ? (
            <p className="text-body-md text-on-surface-variant">Ainda não há convidados.</p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-gutter-md py-gutter-sm border-b border-outline-variant last:border-0">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{member.name}</p>
                    <p className="text-label-md text-on-surface-variant truncate">{member.email}</p>
                  </div>
                  <button type="button" onClick={() => removeMember(member.id)} className="text-label-md text-error hover:underline shrink-0">Remover</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}
