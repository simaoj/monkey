import crypto from 'node:crypto';
import express from 'express';
import { db } from '../db.js';
import { displayNameFor } from '../displayName.js';

const router = express.Router();
const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const now = () => Math.floor(Date.now() / 1000);
const publicCollection = (row) => {
  const ownerName = displayNameFor(row);
  return {
    ownerId: row.ownerId,
    ownerName,
    ownerEmail: row.ownerEmail,
    collectionName: row.collection_name?.trim() || `Coleção de ${ownerName}`,
  };
};

router.get('/collections', async (req, res, next) => {
  try {
    const shared = await db.all(`
      SELECT u.id AS ownerId, u.name, u.display_name, u.email AS ownerEmail, u.collection_name
      FROM collection_shares s JOIN users u ON u.id = s.owner_user_id
      WHERE s.member_user_id = ?
      ORDER BY u.name
    `, [req.user.id]);
    const own = await db.get(`
      SELECT id AS ownerId, name, display_name, email AS ownerEmail, collection_name
      FROM users WHERE id = ?
    `, [req.user.id]);
    res.json({ collections: [{ ...publicCollection(own), isOwner: true }, ...shared.map((s) => ({ ...publicCollection(s), isOwner: false }))] });
  } catch (error) {
    next(error);
  }
});

router.patch('/collections/mine', async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'O nome da coleção deve ter entre 2 e 80 caracteres.' });
    }
    await db.run('UPDATE users SET collection_name = ? WHERE id = ?', [name, req.user.id]);
    res.json({ collectionName: name });
  } catch (error) {
    next(error);
  }
});

router.get('/members', async (req, res, next) => {
  try {
    const members = await db.all(`
      SELECT u.id, u.name, u.display_name, u.email
      FROM collection_shares s JOIN users u ON u.id = s.member_user_id
      WHERE s.owner_user_id = ?
      ORDER BY u.name
    `, [req.user.id]);
    res.json({ members: members.map((member) => ({ id: member.id, name: displayNameFor(member), email: member.email })) });
  } catch (error) {
    next(error);
  }
});

router.delete('/members/:id', async (req, res, next) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isSafeInteger(memberId) || memberId < 1) return res.status(400).json({ error: 'Usuário inválido.' });
    const result = await db.run(
      'DELETE FROM collection_shares WHERE owner_user_id = ? AND member_user_id = ?',
      [req.user.id, memberId]
    );
    if (!result.changes) return res.status(404).json({ error: 'Membro não encontrado.' });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

router.post('/invites', async (req, res, next) => {
  try {
    // A member cannot issue invites for somebody else's collection.
    const token = crypto.randomBytes(32).toString('base64url');
    const expiresAt = now() + 7 * 24 * 60 * 60;
    await db.run(
      'INSERT INTO collection_invites (token_hash, owner_user_id, expires_at) VALUES (?, ?, ?)',
      [tokenHash(token), req.user.id, expiresAt]
    );
    res.status(201).json({ token, expiresAt });
  } catch (error) {
    next(error);
  }
});

router.get('/invites/:token', async (req, res, next) => {
  try {
    const invite = await db.get(`
      SELECT u.id AS ownerId, u.name, u.display_name, u.email AS ownerEmail,
             u.collection_name, i.expires_at AS expiresAt
      FROM collection_invites i JOIN users u ON u.id = i.owner_user_id
      WHERE i.token_hash = ? AND i.expires_at > ?
    `, [tokenHash(req.params.token), now()]);
    if (!invite) return res.status(404).json({ error: 'Convite inválido ou expirado.' });
    res.json({ invite: { ...publicCollection(invite), expiresAt: invite.expiresAt } });
  } catch (error) {
    next(error);
  }
});

router.post('/invites/:token/accept', async (req, res, next) => {
  try {
    const invite = await db.get(
      'SELECT owner_user_id FROM collection_invites WHERE token_hash = ? AND expires_at > ?',
      [tokenHash(req.params.token), now()]
    );
    if (!invite) return res.status(404).json({ error: 'Convite inválido ou expirado.' });
    if (invite.owner_user_id === req.user.id) {
      return res.status(400).json({ error: 'Você já é o dono desta coleção.' });
    }
    // Consuming the token is atomic: only one user can redeem this link.
    const consumed = await db.get(
      'DELETE FROM collection_invites WHERE token_hash = ? AND expires_at > ? RETURNING owner_user_id AS ownerId',
      [tokenHash(req.params.token), now()]
    );
    if (!consumed) return res.status(404).json({ error: 'Convite já utilizado.' });
    await db.run(
      'INSERT OR IGNORE INTO collection_shares (owner_user_id, member_user_id) VALUES (?, ?)',
      [consumed.ownerId, req.user.id]
    );
    res.json({ ownerId: consumed.ownerId });
  } catch (error) {
    next(error);
  }
});

export default router;
