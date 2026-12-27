import { useState, useEffect } from 'react'
import { api } from './api'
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

type Page = 'decks' | 'sets' | 'cards' | 'scanner' | 'deck-detail' | 'card-detail' | 'deck-form' | 'set-form' | 'add-cards' | 'edit-deck-cards'

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('decks')
  const [selectedDeckId, setSelectedDeckId] = useState<number | null>(null)
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null)
  const [selectedSetCode, setSelectedSetCode] = useState<string | null>(null)
  const [addCardsTarget, setAddCardsTarget] = useState<{ type: 'deck' | 'set'; id: string | number } | null>(null)
  const [scannerDeckId, setScannerDeckId] = useState<number | null>(null)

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

  const handleNavigate = (page: string) => {
    if (page !== 'scanner') setScannerDeckId(null)
    setCurrentPage(page as Page)
  }

  const handleDeckClick = (deckId: number) => {
    setSelectedDeckId(deckId)
    setCurrentPage('deck-detail')
  }

  const handleCardClick = (cardId: number) => {
    setSelectedCardId(cardId)
    setCurrentPage('card-detail')
  }

  const handleBack = () => {
    setCurrentPage('decks')
    setSelectedDeckId(null)
  }

  const handleCardBack = () => {
    setCurrentPage('cards')
    setSelectedCardId(null)
  }

  const handleNavigateToScanner = () => {
    setScannerDeckId(null)
    setCurrentPage('scanner')
  }

  const handleCardScanned = () => {
    // After scanning, could navigate to decks or stay on scanner
  }

  return (
    <div className={`min-h-screen flex bg-surface text-on-surface font-body ${currentPage === 'scanner' ? '' : 'pb-20 lg:pb-0'}`}>
      {/* Left Sidebar */}
      <LeftSidebar currentPage={currentPage} onNavigate={handleNavigate} />

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Page Content */}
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
            onCardClick={handleCardClick}
            onNavigateToScanner={handleNavigateToScanner}
            onCreate={() => {
              setSelectedSetCode(null)
              setCurrentPage('set-form')
            }}
            onEdit={(code) => {
              setSelectedSetCode(code)
              setCurrentPage('set-form')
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

        {currentPage === 'cards' && <CardsDetailPage onCardClick={handleCardClick} />}

        {currentPage === 'card-detail' && selectedCardId !== null && (
          <CardDetailPage
            cardId={selectedCardId}
            onBack={handleCardBack}
            onScan={handleNavigateToScanner}
            onDeckClick={handleDeckClick}
          />
        )}

        {currentPage === 'scanner' && (
          <ScannerPage onCardScanned={handleCardScanned} deckId={scannerDeckId} />
        )}

        {currentPage === 'add-cards' && addCardsTarget && (
          <AddCardsPage
            targetType={addCardsTarget.type}
            targetId={addCardsTarget.id}
            onCancel={() => setCurrentPage(addCardsTarget.type === 'deck' ? 'deck-detail' : 'sets')}
            onSaved={() => {
              setCurrentPage(addCardsTarget.type === 'deck' ? 'deck-detail' : 'sets')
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
