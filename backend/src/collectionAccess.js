import { db } from './db.js';

// Never trust the selected owner from a request without checking membership.
export async function resolveCollectionAccess(req, res, next) {
  try {
    const raw = req.get('X-Collection-Owner');
    if (!raw) {
      req.collectionOwnerId = req.user.id;
      return next();
    }
    const ownerId = Number(raw);
    if (!Number.isSafeInteger(ownerId) || ownerId < 1) {
      return res.status(400).json({ error: 'Coleção inválida.' });
    }
    if (ownerId !== req.user.id) {
      const share = await db.get(
        'SELECT 1 FROM collection_shares WHERE owner_user_id = ? AND member_user_id = ?',
        [ownerId, req.user.id]
      );
      if (!share) return res.status(403).json({ error: 'Sem acesso a esta coleção.' });
    }
    req.collectionOwnerId = ownerId;
    next();
  } catch (error) {
    next(error);
  }
}
