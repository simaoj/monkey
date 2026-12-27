import { useState, useEffect } from 'react'
import { api } from '../api'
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
}

export function LeftSidebar({ currentPage, onNavigate }: LeftSidebarProps) {
  const [collectionStats, setCollectionStats] = useState<{ total: number; sets: number } | null>(null)
  const activePage = currentPage === 'deck-detail' || currentPage === 'deck-form'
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
      </div>

      {/* Bottom Section - Collection Stats */}
      <div className="rounded-md bg-surface-container-low p-gutter-md border border-outline-variant">
        <p className="text-label-md text-on-surface font-semibold">Coleção Física</p>
        <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {collectionStats ? `${collectionStats.total} cartas · ${collectionStats.sets} sets` : 'Carregando...'}
        </p>
      </div>
    </aside>
  )
}
