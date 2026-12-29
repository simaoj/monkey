import { useState, useEffect } from 'react'
import { api, SharedCollection } from '../api'
import { MonkeyLogo } from './MonkeyLogo'
import monkeyTitle from '../assets/monkey.svg'

interface NavLink {
  id: string
  label: string
  icon: string
}

const NAV_LINKS: NavLink[] = [
  { id: 'decks', label: 'Decks', icon: 'layers' },
  { id: 'sets', label: 'Sets', icon: 'inventory_2' },
  { id: 'cards', label: 'Cartas', icon: 'style' },
  { id: 'scanner', label: 'Scanner', icon: 'photo_camera' },
]

interface LeftSidebarProps {
  currentPage: string
  onNavigate: (page: string) => void
  userName: string
  onSignOut: () => void
  onOpenProfile: () => void
  collections: SharedCollection[]
  activeOwnerId: number
  onSwitchCollection: (ownerId: number) => void
}

export function LeftSidebar({ currentPage, onNavigate, userName, onSignOut, onOpenProfile, collections, activeOwnerId, onSwitchCollection }: LeftSidebarProps) {
  const [collectionStats, setCollectionStats] = useState<{ total: number; sets: number } | null>(null)
  const activePage = currentPage === 'deck-detail' || currentPage === 'deck-form' || currentPage === 'deck-recommendations'
    ? 'decks'
    : currentPage === 'set-form'
      ? 'sets'
      : currentPage === 'card-detail'
        ? 'cards'
        : currentPage

  useEffect(() => {
    const loadStats = async () => {
      try {
        const stats = await api.getCollectionStats()
        const sets = await api.getSets()
        setCollectionStats({
          total: stats.total,
          sets: sets.length,
        })
      } catch (err) {
        console.error('Failed to load collection stats:', err)
      }
    }

    loadStats()
  }, [])

  return (
    <aside className="hidden lg:flex w-60 min-h-screen bg-surface-container-lowest border-r border-outline-variant p-gutter-lg flex-col justify-between shrink-0">
      {/* Top Section */}
      <div className="flex flex-col gap-gutter-xl">
        {/* Logo */}
        <div className="flex items-center gap-gutter-sm px-gutter-sm">
          <div className="w-10 h-10 rounded-md bg-primary flex items-center justify-center shrink-0">
            <MonkeyLogo size={38} />
          </div>
          <div>
            <img src={monkeyTitle} alt="Monkey" className="h-12 w-auto" />
          </div>
        </div>

        <label className="flex flex-col gap-gutter-xs px-gutter-sm">
          <span className="text-label-sm text-on-surface-variant">Coleção ativa</span>
          <select
            aria-label="Coleção ativa"
            value={activeOwnerId}
            onChange={(event) => onSwitchCollection(Number(event.target.value))}
            className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-gutter-sm text-label-md text-on-surface"
          >
            {collections.map((collection) => (
              <option key={collection.ownerId} value={collection.ownerId}>
                {collection.collectionName}
              </option>
            ))}
          </select>
        </label>

        {/* Navigation */}
        <nav aria-label="Navegação principal" className="flex flex-col gap-gutter-xs">
          {NAV_LINKS.map((link) => {
            const isActive = activePage === link.id
            return (
              <button
                key={link.id}
                onClick={() => onNavigate(link.id)}
                className={`flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-md font-body text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                  {link.icon}
                </span>
                <span>{link.label}</span>
              </button>
            )
          })}
        </nav>
        <button type="button" onClick={() => onNavigate('sharing')} className="flex items-center gap-gutter-md px-gutter-md py-gutter-sm rounded-md text-on-surface-variant hover:bg-surface-container-low text-label-lg">
          <span className="material-symbols-outlined">group_add</span>
          Compartilhar
        </button>
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <div className="rounded-md bg-surface-container-low p-gutter-md border border-outline-variant flex items-start gap-gutter-sm">
          <span className="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-semibold shrink-0">
            {userName.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onOpenProfile} className="text-label-md text-on-surface font-semibold break-words text-left hover:underline">
              {userName}
            </button>
            <p className="text-label-sm text-on-surface-variant tabular-nums mt-gutter-xs">
              {collectionStats ? `${collectionStats.total} cartas · ${collectionStats.sets} sets` : 'Carregando...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sair da conta"
            className="w-9 h-9 rounded-md text-on-surface-variant hover:bg-surface-container flex items-center justify-center shrink-0"
          >
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
      </div>
    </aside>
  )
}
