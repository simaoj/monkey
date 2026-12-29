import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'node:path';
import { db } from './db.js';
import { imageManager } from './imageManager.js';
import cardsRouter from './routes/cards.js';
import decksRouter from './routes/decks.js';
import collectionRouter from './routes/collection.js';
import setsRouter from './routes/sets.js';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import { requireAuth } from './auth.js';
import { resolveCollectionAccess } from './collectionAccess.js';
import sharingRouter from './routes/sharing.js';
import { mcpRoute } from './mcp.js';

dotenv.config({ path: process.env.ENV_FILE || '.env' });

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3001';
const FRONTEND_DIST_DIR = process.env.FRONTEND_DIST_DIR;

// Middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(express.static('public'));
app.use('/api/card-images', express.static('public/card-images'));

// Multer for file uploads
const upload = multer({
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  },
});

// CORS
app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true,
}));

// Routes
app.use('/health', healthRouter);
app.all('/mcp', mcpRoute);
app.use('/api/auth', authRouter);
app.use('/api', requireAuth);
app.use('/api/sharing', sharingRouter);
app.use('/api', resolveCollectionAccess);
app.use('/api/cards', upload.single('image'), cardsRouter);
app.use('/api/decks', decksRouter);
app.use('/api/collection', collectionRouter);
app.use('/api/sets', setsRouter);

// Root endpoint
app.get('/', (req, res) => {
  if (FRONTEND_DIST_DIR) {
    return res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
  }
  res.json({
    name: 'Monkey Backend',
    version: '0.1.0',
    description: 'Yu-Gi-Oh deck manager with YGOPRODeck integration',
    endpoints: {
      health: '/health',
      auth: {
        signup: 'POST /api/auth/signup',
        signin: 'POST /api/auth/signin',
        signout: 'POST /api/auth/signout',
        me: 'GET /api/auth/me',
        displayName: 'PATCH /api/auth/me',
      },
      sharing: {
        collections: 'GET /api/sharing/collections',
        invite: 'POST /api/sharing/invites',
        accept: 'POST /api/sharing/invites/:token/accept',
        members: 'GET /api/sharing/members',
      },
      cards: {
        recognize: 'POST /api/cards/recognize (multipart)',
        search: 'GET /api/cards/search?q=...&type=[name|passcode]',
        random: 'GET /api/cards/random/:count',
      },
      decks: {
        list: 'GET /api/decks',
        create: 'POST /api/decks',
        get: 'GET /api/decks/:id',
        update: 'PATCH /api/decks/:id',
        delete: 'DELETE /api/decks/:id',
        recommendations: 'POST /api/decks/:id/recommendations',
        addCard: 'POST /api/decks/:id/cards',
        removeCard: 'DELETE /api/decks/:id/cards/:cardId',
      },
      collection: {
        list: 'GET /api/collection',
        addCard: 'POST /api/collection/cards',
        stats: 'GET /api/collection/stats',
        search: 'GET /api/collection/search?q=...&type=...&attribute=...',
        get: 'GET /api/collection/:id',
      },
      sets: {
        list: 'GET /api/sets',
        create: 'POST /api/sets',
        get: 'GET /api/sets/:code',
        update: 'PATCH /api/sets/:code',
        stats: 'GET /api/sets/:code/stats',
      },
    },
  });
});

// Native macOS deployment serves the built SPA from the same origin as the API.
if (FRONTEND_DIST_DIR) {
  app.use(express.static(FRONTEND_DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
  });
}

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: `Upload error: ${err.message}`,
    });
  }

  if (err.message === 'Only image files are allowed') {
    return res.status(400).json({
      success: false,
      error: err.message,
    });
  }

  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found',
    path: req.path,
  });
});

// Initialize database and start server
async function start() {
  try {
    console.log('Initializing database...');
    await db.init();
    console.log('Database initialized');

    console.log('Initializing image manager...');
    await imageManager.init();
    const cachedCards = await db.all('SELECT id, passcode, image_url, language FROM cards');
    for (const card of cachedCards) {
      const localImageUrl = await imageManager.getLocalImageUrl(card.passcode, card.language || 'en');
      if (localImageUrl && localImageUrl !== card.image_url) {
        await db.run('UPDATE cards SET image_url = ? WHERE id = ?', [localImageUrl, card.id]);
      }
    }
    console.log('Image manager initialized');

    app.listen(PORT, HOST, () => {
      console.log(`✓ Monkey backend running on http://localhost:${PORT}`);
      console.log(`  Recognizer: ${process.env.RECOGNIZER_URL || 'http://localhost:5001'}`);
      console.log(`  CORS origin: ${CORS_ORIGIN}`);
      console.log(`  Images: http://localhost:${PORT}/card-images`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing database...');
  await db.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, closing database...');
  await db.close();
  process.exit(0);
});
