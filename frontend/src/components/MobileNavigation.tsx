const ITEMS = [
  { id: 'decks', label: 'Decks', icon: 'layers' },
  { id: 'sets', label: 'Sets', icon: 'inventory_2' },
  { id: 'scanner', label: 'Câmera', icon: 'photo_camera' },
  { id: 'cards', label: 'Cartas', icon: 'style' },
  { id: 'sharing', label: 'Coleções', icon: 'group_add' },
]

interface MobileNavigationProps {
  currentPage: string
  onNavigate: (page: string) => void
}

export function MobileNavigation({ currentPage, onNavigate }: MobileNavigationProps) {
  if (currentPage === 'scanner' || currentPage === 'add-cards' || currentPage === 'edit-deck-cards') return null

  const activePage = currentPage === 'deck-detail' || currentPage === 'deck-form' || currentPage === 'deck-recommendations'
    ? 'decks'
    : currentPage === 'set-form'
      ? 'sets'
      : currentPage === 'card-detail'
      ? 'cards'
      : currentPage

  return (
    <nav
      aria-label="Navegação principal"
      className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-lowest border-t border-outline-variant px-gutter-md py-gutter-sm grid grid-cols-6 gap-gutter-xs"
    >
      {ITEMS.map((item) => {
        const active = item.id === activePage
        return (
          <button
            key={item.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
            className={`flex flex-col items-center gap-gutter-xs py-gutter-xs ${
              active ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
            }`}
          >
            <span
              className="material-symbols-outlined"
              style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
            >
              {item.icon}
            </span>
            <span className="text-label-sm">{item.label}</span>
          </button>
        )
      })}
      <button
        type="button"
        onClick={() => onNavigate('profile')}
        aria-current={currentPage === 'profile' ? 'page' : undefined}
        className={`flex flex-col items-center gap-gutter-xs py-gutter-xs ${
          currentPage === 'profile' ? 'text-primary' : 'text-on-surface-variant hover:text-primary'
        }`}
      >
        <span className="material-symbols-outlined">person</span>
        <span className="text-label-sm">Perfil</span>
      </button>
    </nav>
  )
}
