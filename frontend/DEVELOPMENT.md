# Frontend Development Guide

## Project Structure

```
frontend/
├── src/
│   ├── main.tsx              # App entry point
│   ├── App.tsx               # Root component
│   ├── api.ts                # Backend client
│   ├── index.css             # Global styles
│   │
│   └── components/
│       ├── CardUploader.tsx   # Image upload
│       ├── CardDisplay.tsx    # Card results
│       ├── DeckList.tsx       # Deck sidebar
│       └── DeckDetail.tsx     # Deck cards
│
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── .eslintrc.cjs
├── Dockerfile
└── README.md
```

## Development Workflow

### Setup

```bash
npm install
cp .env.example .env
```

### Run Dev Server

```bash
npm run dev
```

Runs on `http://localhost:3001` with:
- Fast HMR (Hot Module Reloading)
- Proxy to backend API
- TypeScript strict mode
- ESLint checking

### Build Production

```bash
npm run build
```

Creates optimized `dist/` folder (~50KB gzipped)

### Preview Production Build

```bash
npm run preview
```

Runs production build locally at `http://localhost:4173`

## Component Development

### Creating a New Component

1. Create file in `src/components/YourComponent.tsx`:

```typescript
import { useState } from 'react'

interface Props {
  title: string
  onAction: () => void
}

export function YourComponent({ title, onAction }: Props) {
  const [state, setState] = useState(false)

  return (
    <div className="card-gradient p-6 rounded-xl">
      <h2 className="text-2xl font-bold mb-4">{title}</h2>
      {/* Component content */}
      <button onClick={onAction} className="btn-primary">
        Action
      </button>
    </div>
  )
}
```

2. Import and use in `App.tsx`:

```typescript
import { YourComponent } from './components/YourComponent'

function App() {
  return <YourComponent title="Hello" onAction={() => console.log('clicked')} />
}
```

### Component Best Practices

- **Props first** — Prefer props over state
- **Custom hooks** — Extract reusable logic
- **Early returns** — Guard against null/undefined
- **TypeScript** — Type all props and returns
- **Memoization** — Use `React.memo` for expensive renders

Example:

```typescript
interface Props {
  items: Item[]
  loading?: boolean
  error?: string
}

export function ItemList({ items, loading = false, error }: Props) {
  if (error) return <Error message={error} />
  if (loading) return <Spinner />
  if (items.length === 0) return <Empty />
  
  return <List items={items} />
}
```

## Styling with Tailwind

### Using Tailwind Classes

```typescript
<div className="bg-slate-900 p-4 rounded-lg hover:bg-slate-800 transition-colors">
  <h2 className="text-xl font-bold text-amber-300 mb-2">Title</h2>
  <p className="text-gray-400">Content</p>
</div>
```

### Custom Classes in `index.css`

```css
@layer components {
  .card-gradient {
    @apply bg-gradient-to-b from-indigo-900/20 to-purple-900/20 border border-indigo-700/30;
  }
  
  .btn-primary {
    @apply px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50;
  }
}
```

### Responsive Design

```typescript
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {/* Stacks on mobile, 2 cols on tablet, 3 cols on desktop */}
</div>
```

## API Integration

### Using the API Client

```typescript
import { api } from '../api'

// In component
const [decks, setDecks] = useState<Deck[]>([])
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)

useEffect(() => {
  const loadDecks = async () => {
    try {
      const data = await api.getDecks()
      setDecks(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }
  
  loadDecks()
}, [])
```

### Adding New API Methods

In `src/api.ts`:

```typescript
export const api = {
  // ... existing methods
  
  async getCardStats(cardId: number) {
    const { data } = await axios.get(`${API_BASE}/cards/${cardId}/stats`)
    return data
  }
}
```

Then use in component:

```typescript
const stats = await api.getCardStats(cardId)
```

## State Management

Current setup uses React hooks + Context API (not needed yet, but ready to scale)

### Hook Pattern (Current)

```typescript
function App() {
  const [decks, setDecks] = useState<Deck[]>([])
  
  const handleCreateDeck = async (name: string) => {
    const newDeck = await api.createDeck(name)
    setDecks([...decks, newDeck])
  }
  
  return <DeckList decks={decks} onCreateDeck={handleCreateDeck} />
}
```

### Context Pattern (For Shared State)

```typescript
// context/DeckContext.tsx
import { createContext, useContext, useState } from 'react'

interface DeckContextType {
  decks: Deck[]
  addDeck: (deck: Deck) => void
}

const DeckContext = createContext<DeckContextType | null>(null)

export function DeckProvider({ children }: { children: React.ReactNode }) {
  const [decks, setDecks] = useState<Deck[]>([])
  
  return (
    <DeckContext.Provider value={{ decks, addDeck: (d) => setDecks([...decks, d]) }}>
      {children}
    </DeckContext.Provider>
  )
}

export function useDecks() {
  const context = useContext(DeckContext)
  if (!context) throw new Error('useDecks must be used within DeckProvider')
  return context
}
```

Usage:

```typescript
function App() {
  return (
    <DeckProvider>
      <MyComponent />
    </DeckProvider>
  )
}

function MyComponent() {
  const { decks, addDeck } = useDecks()
  // ...
}
```

## Type Safety

TypeScript is in strict mode. All types must be explicit:

```typescript
// ❌ Bad: missing types
function handleClick(event) {
  const value = event.target.value
  setState(value)
}

// ✓ Good: explicit types
function handleClick(event: React.ChangeEvent<HTMLInputElement>): void {
  const value: string = event.target.value
  setState(value)
}
```

### Common Types

```typescript
// Events
React.ChangeEvent<HTMLInputElement>
React.FormEvent<HTMLFormElement>
React.MouseEvent<HTMLButtonElement>

// Async
Promise<T>
async () => Promise<void>

// API
interface Card { ... }
type CardId = number
```

## Error Handling

### Try-Catch Pattern

```typescript
async function loadData() {
  try {
    const data = await api.getDecks()
    setDecks(data)
    setError(null)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    setError(message)
    console.error(err)
  } finally {
    setLoading(false)
  }
}
```

### Error Boundary (Optional)

```typescript
class ErrorBoundary extends React.Component {
  state = { hasError: false }
  
  static getDerivedStateFromError(error: Error) {
    return { hasError: true }
  }
  
  componentDidCatch(error: Error) {
    console.error(error)
  }
  
  render() {
    if (this.state.hasError) {
      return <div>Something went wrong</div>
    }
    return this.props.children
  }
}
```

## Performance Optimization

### Memoization

```typescript
import { memo, useMemo, useCallback } from 'react'

// Memoize component to prevent re-renders
const CardItem = memo(function CardItem({ card, onRemove }: Props) {
  return <div>{card.name}</div>
})

// Memoize expensive computations
const stats = useMemo(
  () => calculateStats(cards),
  [cards] // recalculate only when cards change
)

// Memoize callbacks to pass to memoized children
const handleRemove = useCallback((id: number) => {
  removeCard(id)
}, [removeCard])
```

### Code Splitting

```typescript
// Before: everything in one bundle
import { DeckBuilder } from './pages/DeckBuilder'

// After: lazy load route
import { lazy, Suspense } from 'react'

const DeckBuilder = lazy(() => import('./pages/DeckBuilder'))

function App() {
  return (
    <Suspense fallback={<Loading />}>
      <DeckBuilder />
    </Suspense>
  )
}
```

### Image Optimization

```typescript
// Use srcSet for responsive images
<img
  src="/card-sm.jpg"
  srcSet="/card-sm.jpg 480w, /card-md.jpg 1024w"
  sizes="(max-width: 480px) 480px, 1024px"
  alt="Card"
/>

// Lazy load images
<img
  src={card.image_url}
  alt={card.name}
  loading="lazy"
  decoding="async"
/>
```

## Testing

Add Jest + React Testing Library:

```bash
npm install --save-dev @testing-library/react @testing-library/jest-dom vitest
```

Example test:

```typescript
import { render, screen } from '@testing-library/react'
import { DeckList } from './DeckList'

test('renders deck list', () => {
  const decks = [{ id: 1, name: 'Test Deck', cards: [] }]
  render(<DeckList decks={decks} onSelectDeck={() => {}} />)
  
  expect(screen.getByText('Test Deck')).toBeInTheDocument()
})
```

## Debugging

### Browser DevTools

1. **React DevTools** — Chrome/Firefox extension
   - Inspect component tree
   - View props and state
   - Profile performance

2. **Console** — F12 → Console
   - Log with `console.log()`
   - See errors and warnings

3. **Network** — F12 → Network
   - Monitor API calls
   - Check response status/timing

### VS Code Extensions

- **ES7+ React/Redux/React-Native snippets**
- **Tailwind CSS IntelliSense**
- **TypeScript Vue Plugin**

## Deployment

### Build Optimization

```bash
npm run build
# Check bundle size
npx vite-plugin-visualizer dist/stats.html
```

### Environment Variables

Create `.env.production`:

```
VITE_API_BASE=https://api.example.com
```

Access in code:

```typescript
const apiBase = import.meta.env.VITE_API_BASE
```

### Vercel Deployment

1. Connect GitHub repo to Vercel
2. Set environment variables in dashboard
3. Push to main branch to deploy

### Docker Deployment

```bash
docker build -t monkey-frontend .
docker run -p 3001:3001 monkey-frontend
```

## Common Tasks

### Add a New Page

1. Create `src/pages/NewPage.tsx`
2. Add route in `App.tsx` (or use routing library)
3. Import and render

### Modify Card Display

Edit `src/components/CardDisplay.tsx`:
- Add new fields from Card type
- Update layout with Tailwind
- Handle missing data gracefully

### Change Colors

Update `tailwind.config.js`:

```javascript
theme: {
  extend: {
    colors: {
      primary: '#...',
      secondary: '#...',
    }
  }
}
```

### Add Dark/Light Mode

```typescript
const [darkMode, setDarkMode] = useState(true)

<html className={darkMode ? 'dark' : 'light'}>
  {/* ... */}
</html>
```

Then use in Tailwind:

```css
.dark .some-element {
  @apply bg-black;
}
.light .some-element {
  @apply bg-white;
}
```

## Troubleshooting

### "Module not found"

- Check import path is correct
- Run `npm install` if added new package
- Restart dev server

### TypeScript errors

Run type check:
```bash
npx tsc --noEmit
```

### Hot reload not working

- Restart dev server: `npm run dev`
- Check file is in `src/` directory
- Clear browser cache (Cmd+Shift+R)

### API not responding

- Check backend is running on port 3000
- Check CORS_ORIGIN in backend .env
- Check network tab in DevTools

## Resources

- [React Docs](https://react.dev)
- [Vite Docs](https://vitejs.dev)
- [Tailwind CSS](https://tailwindcss.com)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
