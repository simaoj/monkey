import express from 'express';
import { db } from '../db.js';
import { displayNameFor } from '../displayName.js';
import {
  clearSessionCookie,
  createSessionToken,
  hashPassword,
  setSessionCookie,
  verifyPassword,
  verifySessionToken,
  requireAuth,
} from '../auth.js';

const router = express.Router();

function signupEnabled() {
  return String(process.env.SIGNUP_ENABLED ?? 'true').trim().toLowerCase() !== 'false';
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    displayName: displayNameFor(user),
    email: user.email,
    created_at: user.created_at,
  };
}

function sessionFromRequest(req) {
  const cookie = String(req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('monkey_session='));
  if (!cookie) return null;
  return verifySessionToken(decodeURIComponent(cookie.slice(cookie.indexOf('=') + 1)));
}

router.get('/config', (req, res) => {
  res.json({ signupEnabled: signupEnabled() });
});

router.post('/signup', async (req, res, next) => {
  try {
    if (!signupEnabled()) {
      return res.status(403).json({ error: 'O cadastro de novos usuários está desabilitado.' });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Nome deve ter pelo menos 2 caracteres.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres.' });
    }

    const existing = await db.get('SELECT id FROM users WHERE email = ? COLLATE NOCASE', [email]);
    if (existing) return res.status(409).json({ error: 'Já existe uma conta com este e-mail.' });

    const userCount = await db.get('SELECT COUNT(*) AS count FROM users');
    const passwordHash = await hashPassword(password);
    const result = await db.run(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );

    if (userCount.count === 0) {
      await db.run('UPDATE decks SET user_id = ? WHERE user_id IS NULL', [result.id]);
      await db.run('UPDATE sets SET user_id = ? WHERE user_id IS NULL', [result.id]);
      await db.run('UPDATE collection_printings SET user_id = ? WHERE user_id IS NULL', [result.id]);
    }

    const user = await db.get('SELECT id, name, email, created_at FROM users WHERE id = ?', [result.id]);
    setSessionCookie(res, createSessionToken(user));
    res.status(201).json({ success: true, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/signin', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await db.get('SELECT * FROM users WHERE email = ? COLLATE NOCASE', [email]);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: 'E-mail ou senha inválidos.' });
    }

    setSessionCookie(res, createSessionToken(user));
    res.json({ success: true, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.post('/signout', (req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

router.get('/me', async (req, res, next) => {
  try {
    const session = sessionFromRequest(req);
    if (!session) return res.status(401).json({ error: 'Authentication required' });
    const user = await db.get('SELECT id, name, display_name, email, created_at FROM users WHERE id = ?', [session.sub]);
    if (!user) {
      clearSessionCookie(res);
      return res.status(401).json({ error: 'Authentication required' });
    }
    res.json({ success: true, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    if (typeof req.body?.displayName !== 'string') {
      return res.status(400).json({ error: 'Informe como você quer ser chamado.' });
    }
    const displayName = req.body.displayName.trim();
    if (displayName.length > 60 || (displayName.length > 0 && displayName.length < 2)) {
      return res.status(400).json({ error: 'Use entre 2 e 60 caracteres, ou deixe em branco para restaurar.' });
    }
    const result = await db.run('UPDATE users SET display_name = ? WHERE id = ?', [displayName || null, req.user.id]);
    if (!result.changes) return res.status(401).json({ error: 'Authentication required' });
    const user = await db.get('SELECT id, name, display_name, email, created_at FROM users WHERE id = ?', [req.user.id]);
    res.json({ user: publicUser(user) });
  } catch (error) {
    next(error);
  }
});

export default router;
