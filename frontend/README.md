# Monkey Frontend

Modern React web interface for Yu-Gi-Oh deck management with AI-powered card recognition.

## Features

- 📸 **Card Recognition** — Upload photos of physical Yu-Gi-Oh cards
- 🎴 **Deck Builder** — Create, manage, and organize deck lists
- 🔍 **Card Lookup** — Search and browse card database
- 📊 **Deck Statistics** — View monster/spell/trap ratios
- 🎨 **Modern UI** — Dark theme optimized for TCG content
- ⚡ **Real-time Updates** — Instant feedback on deck changes

## Tech Stack

- **React 18** — UI framework
- **TypeScript** — Type safety
- **Vite** — Lightning-fast build tool
- **TailwindCSS** — Utility-first styling
- **Axios** — HTTP client
- **Lucide React** — Icon library

## Setup

### Requirements

- Node.js 18+
- Backend running on `http://localhost:3000`

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

App will be available at `http://localhost:3001`

The dev server includes a proxy to the backend API (`/api` → `http://localhost:3000`)

### Build for Production

```bash
npm run build
```

Output: `dist/`

Preview:
```bash
npm run preview
```

## Project Structure

```
src/
├── main.tsx           # Entry point
├── App.tsx            # Root component
├── api.ts             # Backend API client
├── index.css          # Global styles with Tailwind
│
└── components/
    ├── CardUploader.tsx    # Image upload & recognition
    ├── CardDisplay.tsx     # Recognition results
    ├── DeckList.tsx        # Deck management
    └── DeckDetail.tsx      # Deck cards & stats
```

## API Integration

The frontend calls the Monkey backend at `http://localhost:3000`:

### Card Recognition

```typescript
// Upload image
POST /api/cards/recognize
Content-Type: multipart/form-data

Response: CardRecognitionResult[]
```

### Deck Management

```typescript
// Get all decks
GET /api/decks

// Create deck
POST /api/decks
{ name, description }

// Get deck details
GET /api/decks/:id

// Add card
POST /api/decks/:id/cards
{ cardId, quantity }

// Remove card
DELETE /api/decks/:id/cards/:cardId

// Delete deck
DELETE /api/decks/:id
```

## Components

### CardUploader

Handles image upload with preview and recognition.

**Props:**
- `onSuccess(results: CardRecognitionResult[])` — Called when recognition completes

### CardDisplay

Shows recognized card with metadata and "Add to Deck" button.

**Props:**
- `result: CardRecognitionResult` — Recognition result
- `onAddToDeck(cardId: number)` — Add to selected deck

### DeckList

Sidebar with all decks and create new deck form.

**Props:**
- `decks: Deck[]` — List of decks
- `onSelectDeck(deck: Deck)` — Select deck
- `onCreateDeck(name, description)` — Create new deck
- `onDeleteDeck(id)` — Delete deck
- `selectedDeckId?: number` — Currently selected deck

### DeckDetail

Shows cards in selected deck with stats and removal options.

**Props:**
- `deck: Deck` — Deck to display
- `onAddCard(cardId, quantity)` — Add card
- `onRemoveCard(cardId)` — Remove card

## Styling

Tailwind CSS with custom extensions:

```css
/* Custom colors */
yugioh.dark: #1a1a2e
yugioh.accent: #d4a574
yugioh.border: #16213e

/* Component classes */
.card-gradient     /* Card background */
.btn-primary       /* Primary button */
.btn-secondary     /* Secondary button */
.input-field       /* Form input */
```

## State Management

Simple React hooks for state:

- `decks` — List of decks
- `selectedDeck` — Currently selected deck
- `recognitionResults` — Card recognition results
- `loading` — Initial load state
- `error` — Error messages
- `backendStatus` — Backend connectivity

For larger apps, consider:
- **Context API** — Shared state
- **Zustand** — Lightweight state management
- **Redux** — Complex state trees

## Error Handling

Errors are displayed in a dismissible alert with:
- Error icon
- Clear error message
- Dismiss button

Backend connection errors are caught and shown on startup.

## Performance

- **Lazy loading** — Components load on demand
- **Image optimization** — Card images sized responsively
- **Code splitting** — Vite auto-splits routes
- **Caching** — Browser caches card images

Future optimizations:
- React.lazy() for route-based splitting
- Image lazy loading with Intersection Observer
- Service Worker for offline support

## Development

### Linting

```bash
npm run lint
```

### Type Checking

TypeScript strict mode is enabled by default:

```bash
npx tsc --noEmit
```

### Code Style

ESLint + TypeScript with recommendations for:
- React Hooks best practices
- TypeScript strict rules
- React Refresh for HMR

## Browser Support

- Chrome/Chromium 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Troubleshooting

### "Cannot reach backend"

Make sure:
1. Backend is running: `npm run dev` in `backend/`
2. Backend is on port 3000
3. No firewall blocking localhost

### "Port 3001 already in use"

Change port in `vite.config.ts`:

```typescript
server: {
  port: 3002,  // or any available port
}
```

### Blank screen

Check browser console for errors:
- F12 → Console
- Look for red errors
- Check Network tab for failed requests

### Images not loading

Card images come from YGOPRODeck API:
- Check image_url in response
- Verify CORS headers
- Try different card

## Deployment

### Vercel

```bash
vercel
```

Environment variables:
```
VITE_API_BASE=https://api.example.com
```

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install && npm run build
EXPOSE 3001
CMD ["npm", "run", "preview"]
```

### Netlify

```bash
netlify deploy
```

Redirects for SPA in `netlify.toml`:
```toml
[[redirects]]
from = "/*"
to = "/index.html"
status = 200
```

## Future Features

- **User Accounts** — Save decks to cloud
- **Card Search** — Advanced filters
- **Deck Export** — YDK format
- **Deck Import** — Import from YGOPRODeck
- **Deck Analytics** — Consistency, ratios, recommendations
- **Multiplayer** — Real-time collaborative deck building
- **Dark/Light Theme** — Theme toggle
- **Internationalization** — Portuguese, Japanese, etc.
- **Offline Support** — Service Worker caching
- **PWA** — Install as app

## Contributing

1. Create feature branch: `git checkout -b feature/x`
2. Commit changes: `git commit -am 'Add feature x'`
3. Push: `git push origin feature/x`
4. Open PR

## License

ISC

## Support

- 📖 Docs: See `QUICKSTART.md` in root
- 🐛 Issues: GitHub Issues
- 💬 Discussions: GitHub Discussions
## Instalação como app (PWA)

Com o frontend publicado em HTTPS, abra **Meu perfil → Instalar app**. No
Android/Chrome, confirme o convite de instalação; se ele não aparecer, use o
menu ⋮ do navegador. No iPhone ou iPad, abra o site no Safari e use
**Compartilhar → Adicionar à Tela de Início**. A opção no perfil também mostra
essas instruções.

O manifesto, os ícones e o service worker são entregues com o build do Vite.
O worker guarda **apenas** a página pública de indisponibilidade: cartas,
sessões, imagens e respostas da API não são armazenadas para uso offline.
Sem conexão, o acervo e o scanner não funcionam. A instalação pode ser
testada em `localhost`, mas dispositivos remotos exigem HTTPS válido.
