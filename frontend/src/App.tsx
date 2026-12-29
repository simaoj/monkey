import { useState, useEffect } from 'react'
import { api, SharedCollection, User } from './api'
import { LeftSidebar } from './components/LeftSidebar'
import { MobileNavigation } from './components/MobileNavigation'
import { DecksHomePage } from './pages/DecksHomePage'
import { DeckDetailPage } from './pages/DeckDetailPage'
import { SetsDetailPage } from './pages/SetsDetailPage'
import { CardsDetailPage } from './pages/CardsDetailPage'
import { CardDetailPage } from './pages/CardDetailPage'
import { ScannerPage } from './pages/ScannerPage'
import { DeckFormPage } from './pages/DeckFormPage'
import { SetFormPage } from './pages/SetFormPage'
import { AddCardsPage } from './pages/AddCardsPage'
import { EditDeckCardsPage } from './pages/EditDeckCardsPage'
import { DeckRecommendationsPage } from './pages/DeckRecommendationsPage'
import { AuthPage } from './pages/AuthPage'
import { SharingPage } from './pages/SharingPage'
import { ProfilePage } from './pages/ProfilePage'

type Page = 'decks' | 'sets' | 'cards' | 'scanner' | 'deck-detail' | 'card-detail' | 'deck-form' | 'set-form' | 'add-cards' | 'edit-deck-cards' | 'deck-recommendations' | 'sharing' | 'profile'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [collections, setCollections] = useState<SharedCollection[]>([])
  const [activeOwnerId, setActiveOwnerId] = useState<number | null>(null)
  const [collectionError, setCollectionError] = useState<string | null>(null)
  const inviteToken = new URLSearchParams(window.location.search).get('invite')
  const [currentPage, setCurrentPage] = useState<Page>('decks')
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null)
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null)
  const [cardDetailReturnPage, setCardDetailReturnPage] = useState<Page>('cards')
  const [selectedSetCode, setSelectedSetCode] = useState<string | null>(null)
  const [addCardsTarget, setAddCardsTarget] = useState<{ type: 'deck' | 'set'; id: string | number } | { type: 'collection' } | null>(null)
  const [scannerDeckId, setScannerDeckId] = useState<number | null>(null)
  const [scannerSetCode, setScannerSetCode] = useState<string | null>(null)

  useEffect(() => {
    const checkHealth = async () => {
      try {
        await api.getHealth()
      } catch (err) {
        console.error('Backend health check failed:', err)
      }
    }

    checkHealth()
  }, [])

  useEffect(() => {
    api.getCurrentUser()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false))

    const handleUnauthorized = () => setUser(null)
    window.addEventListener('monkey:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('monkey:unauthorized', handleUnauthorized)
  }, [])

  useEffect(() => {
    if (!user) {
      api.setActiveCollection(null)
      setActiveOwnerId(null)
      setCollections([])
      return
    }
    let active = true
    api.getSharedCollections()
      .then((items) => {
        if (!active) return
        const stored = Number(localStorage.getItem(`monkey:collection:${user.id}`))
        const ownerId = items.some((item) => item.ownerId === stored) ? stored : user.id
        api.setActiveCollection(ownerId)
        setCollections(items)
        setActiveOwnerId(ownerId)
        setCollectionError(null)
        if (inviteToken) setCurrentPage('sharing')
      })
      .catch(() => {
        if (active) setCollectionError('Não foi possível carregar suas coleções. Recarregue a página.')
      })
    return () => { active = false }
  }, [user?.id])

  useEffect(() => {
    if (!user) return
    const handleForbidden = () => {
      api.setActiveCollection(user.id)
      localStorage.setItem(`monkey:collection:${user.id}`, String(user.id))
      setActiveOwnerId(user.id)
      setSelectedDeckId(null)
      setSelectedCardId(null)
      setSelectedSetCode(null)
      setCurrentPage('decks')
      api.getSharedCollections().then(setCollections).catch(() => {})
    }
    window.addEventListener('monkey:collection-forbidden', handleForbidden)
    return () => window.removeEventListener('monkey:collection-forbidden', handleForbidden)
  }, [user?.id])

  const switchCollection = (ownerId: number) => {
    if (!user || !collections.some((item) => item.ownerId === ownerId)) return
    api.setActiveCollection(ownerId)
    localStorage.setItem(`monkey:collection:${user.id}`, String(ownerId))
    setActiveOwnerId(ownerId)
    setSelectedDeckId(null)
    setSelectedCardId(null)
    setSelectedSetCode(null)
    setAddCardsTarget(null)
    setCurrentPage('decks')
  }

  const handleAcceptInvite = async (ownerId: number) => {
    const items = await api.getSharedCollections()
    setCollections(items)
    if (items.some((item) => item.ownerId === ownerId) && user) {
      api.setActiveCollection(ownerId)
      localStorage.setItem(`monkey:collection:${user.id}`, String(ownerId))
      setActiveOwnerId(ownerId)
      setSelectedDeckId(null)
      setSelectedCardId(null)
      setSelectedSetCode(null)
      setCurrentPage('decks')
      window.history.replaceState(null, '', window.location.pathname)
    }
  }

  const handleNavigate = (page: string) => {
    if (page !== 'scanner') {
      setScannerDeckId(null)
      setScannerSetCode(null)
    }
    setCurrentPage(page as Page)
  }

  const handleDeckClick = (deckId: number) => {
    setSelectedDeckId(deckId)
    setCurrentPage('deck-detail')
  }

  const handleCardClick = (cardId: number, returnPage: Page = 'cards') => {
    setSelectedCardId(cardId)
    setCardDetailReturnPage(returnPage)
    setCurrentPage('card-detail')
  }

  const handleBack = () => {
    setCurrentPage('decks')
    setSelectedDeckId(null)
  }

  const handleCardBack = () => {
    setCurrentPage(cardDetailReturnPage)
    setSelectedCardId(null)
  }

  const handleNavigateToScanner = () => {
    setScannerDeckId(null)
    setScannerSetCode(null)
    setCurrentPage('scanner')
  }

  const handleCardScanned = () => {
    // After scanning, could navigate to decks or stay on scanner
  }

  const handleSignOut = async () => {
    try {
      await api.signout()
    } finally {
      setUser(null)
      api.setActiveCollection(null)
      setCollections([])
      setActiveOwnerId(null)
      setCurrentPage('decks')
      setSelectedDeckId(null)
      setSelectedCardId(null)
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <p className="text-body-md text-on-surface-variant">Carregando...</p>
      </div>
    )
  }

  if (!user) {
    return <AuthPage onAuthenticated={setUser} />
  }

  if (collectionError) {
    return <div role="alert" className="min-h-screen bg-surface text-on-surface flex flex-col items-center justify-center gap-gutter-md">
      <p>{collectionError}</p>
      <button type="button" onClick={() => window.location.reload()} className="px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary">Recarregar</button>
    </div>
  }

  if (activeOwnerId === null) {
    return <div className="min-h-screen bg-surface flex items-center justify-center text-on-surface-variant">Carregando coleções...</div>
  }

  const activeCollection = collections.find((item) => item.ownerId === activeOwnerId)
  const ownCollection = collections.find((item) => item.ownerId === user.id)
  if (!activeCollection || !ownCollection) return null

  return (
    <div key={activeOwnerId} className={`min-h-screen flex bg-surface text-on-surface font-body ${currentPage === 'scanner' ? '' : 'pb-20 lg:pb-0'}`}>
      {/* Left Sidebar */}
      <LeftSidebar
        currentPage={currentPage}
        onNavigate={handleNavigate}
        userName={user.displayName}
        onSignOut={handleSignOut}
        onOpenProfile={() => setCurrentPage('profile')}
        collections={collections}
        activeOwnerId={activeOwnerId}
        onSwitchCollection={switchCollection}
      />

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Page Content */}
        {currentPage === 'profile' && (
          <ProfilePage
            user={user}
            onSaved={(updated) => {
              setUser(updated)
              api.getSharedCollections().then(setCollections).catch(() => {})
            }}
            onBack={() => setCurrentPage('decks')}
            onSignOut={handleSignOut}
          />
        )}
        {currentPage === 'sharing' && (
          <SharingPage
            activeCollection={activeCollection}
            ownCollection={ownCollection}
            collections={collections}
            inviteToken={inviteToken}
            onAccepted={handleAcceptInvite}
            onSwitchCollection={switchCollection}
            onRenamed={(name) => setCollections((items) => items.map((item) =>
              item.ownerId === user.id ? { ...item, collectionName: name } : item
            ))}
            onBack={() => {
              if (inviteToken) window.history.replaceState(null, '', window.location.pathname)
              setCurrentPage('decks')
            }}
          />
        )}
        {currentPage === 'decks' && (
          <DecksHomePage
            onNavigateToDeck={handleDeckClick}
            onNavigateToScanner={handleNavigateToScanner}
            onNavigateToSets={() => setCurrentPage('sets')}
            onNavigateToCards={() => setCurrentPage('cards')}
            onCreateDeck={() => {
              setSelectedDeckId(null)
              setCurrentPage('deck-form')
            }}
          />
        )}

        {currentPage === 'deck-detail' && selectedDeckId !== null && (
          <DeckDetailPage
            deckId={selectedDeckId}
            onBack={handleBack}
            onNavigateToScanner={() => {
              setScannerDeckId(selectedDeckId)
              setCurrentPage('scanner')
            }}
            onEdit={() => setCurrentPage('deck-form')}
            onAddCards={() => {
              setAddCardsTarget({ type: 'deck', id: selectedDeckId })
              setCurrentPage('add-cards')
            }}
            onEditCards={() => setCurrentPage('edit-deck-cards')}
            onRecommendations={() => setCurrentPage('deck-recommendations')}
          />
        )}

        {currentPage === 'deck-recommendations' && selectedDeckId !== null && (
          <DeckRecommendationsPage
            deckId={selectedDeckId}
            onBack={() => setCurrentPage('deck-detail')}
          />
        )}

        {currentPage === 'deck-form' && (
          <DeckFormPage
            deckId={selectedDeckId}
            onCancel={() => setCurrentPage(selectedDeckId ? 'deck-detail' : 'decks')}
            onSaved={(deckId) => {
              setSelectedDeckId(deckId)
              setCurrentPage('deck-detail')
            }}
          />
        )}

        {currentPage === 'sets' && (
          <SetsDetailPage
            initialSetCode={selectedSetCode}
            onCardClick={(cardId) => handleCardClick(cardId, 'sets')}
            onNavigateToScanner={(code) => {
              setScannerDeckId(null)
              setScannerSetCode(code ?? null)
              setCurrentPage('scanner')
            }}
            onCreate={() => {
              setSelectedSetCode(null)
              setCurrentPage('set-form')
            }}
            onEdit={(code) => {
              setSelectedSetCode(code)
              setCurrentPage('set-form')
            }}
            onAddCards={(code) => {
              setSelectedSetCode(code)
              setAddCardsTarget({ type: 'set', id: code })
              setCurrentPage('add-cards')
            }}
          />
        )}

        {currentPage === 'set-form' && (
          <SetFormPage
            setCode={selectedSetCode}
            onCancel={() => setCurrentPage('sets')}
            onSaved={(code) => {
              setSelectedSetCode(code)
              setCurrentPage('sets')
            }}
          />
        )}

        {currentPage === 'cards' && (
          <CardsDetailPage
            onCardClick={handleCardClick}
            onAddCards={() => {
              setAddCardsTarget({ type: 'collection' })
              setCurrentPage('add-cards')
            }}
          />
        )}

        {currentPage === 'card-detail' && selectedCardId !== null && (
          <CardDetailPage
            cardId={selectedCardId}
            onBack={handleCardBack}
            onScan={handleNavigateToScanner}
            onDeckClick={handleDeckClick}
          />
        )}

        {currentPage === 'scanner' && (
          <ScannerPage onCardScanned={handleCardScanned} deckId={scannerDeckId} setCode={scannerSetCode} />
        )}

        {currentPage === 'add-cards' && addCardsTarget && (
          <AddCardsPage
            targetType={addCardsTarget.type}
            targetId={addCardsTarget.type === 'collection' ? undefined : addCardsTarget.id}
            onCancel={() => {
              const type = addCardsTarget.type
              setCurrentPage(type === 'deck' ? 'deck-detail' : type === 'set' ? 'sets' : 'cards')
            }}
            onSaved={() => {
              const type = addCardsTarget.type
              setCurrentPage(type === 'deck' ? 'deck-detail' : type === 'set' ? 'sets' : 'cards')
              setAddCardsTarget(null)
            }}
          />
        )}

        {currentPage === 'edit-deck-cards' && selectedDeckId !== null && (
          <EditDeckCardsPage
            deckId={selectedDeckId}
            onBack={() => setCurrentPage('deck-detail')}
            onSaved={() => setCurrentPage('deck-detail')}
          />
        )}
      </div>
      <MobileNavigation currentPage={currentPage} onNavigate={handleNavigate} />
    </div>
  )
}

export default App
