import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import express from 'express';

test('invite grants edit access to one user, and owner can revoke it', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'monkey-sharing-'));
  process.env.DB_PATH = path.join(directory, 'cards.db');
  process.env.AUTH_SECRET = 'test-only-auth-secret-with-at-least-32-characters';
  const { db } = await import('../src/db.js');
  const { requireAuth } = await import('../src/auth.js');
  const { resolveCollectionAccess } = await import('../src/collectionAccess.js');
  const { default: authRouter } = await import('../src/routes/auth.js');
  const { default: sharingRouter } = await import('../src/routes/sharing.js');
  const { default: decksRouter } = await import('../src/routes/decks.js');
  const { default: setsRouter } = await import('../src/routes/sets.js');
  const { default: collectionRouter } = await import('../src/routes/collection.js');
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter);
  app.use('/api', requireAuth);
  app.use('/api/sharing', sharingRouter);
  app.use('/api', resolveCollectionAccess);
  app.use('/api/decks', decksRouter);
  app.use('/api/sets', setsRouter);
  app.use('/api/collection', collectionRouter);
  const server = createServer(app);
  let listening = false;

  try {
    await db.init();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    listening = true;
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const request = async (url, { method = 'GET', body, cookie, ownerId } = {}) => {
      const response = await fetch(base + url, {
        method,
        headers: {
          ...(body ? { 'content-type': 'application/json' } : {}),
          ...(cookie ? { cookie } : {}),
          ...(ownerId ? { 'X-Collection-Owner': String(ownerId) } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
    };
    const signup = async (name) => {
      const result = await request('/auth/signup', {
        method: 'POST',
        body: { name, email: `${name}@example.com`, password: 'test-password-123' },
      });
      assert.equal(result.status, 201);
      return { id: result.body.user.id, cookie: result.cookie };
    };

    const owner = await signup('Owner');
    const member = await signup('Member');
    const outsider = await signup('Outsider');
    await db.run('UPDATE users SET name = ? WHERE id = ?', ['Endereço pessoal de Owner', owner.id]);
    let profile = await request('/auth/me', { cookie: owner.cookie });
    assert.equal(profile.body.user.displayName, 'Owner');
    let result = await request('/sharing/collections', { cookie: owner.cookie });
    assert.equal(result.body.collections[0].collectionName, 'Coleção de Owner');
    result = await request('/auth/me', { method: 'PATCH', body: { displayName: '  José  ' }, cookie: owner.cookie });
    assert.equal(result.status, 200);
    assert.equal(result.body.user.displayName, 'José');
    result = await request('/sharing/collections', { cookie: owner.cookie });
    assert.equal(result.body.collections[0].collectionName, 'Coleção de José');
    result = await request('/auth/me', { method: 'PATCH', body: { displayName: 'a' }, cookie: owner.cookie });
    assert.equal(result.status, 400);
    result = await request('/auth/me', { method: 'PATCH', body: { displayName: '' }, cookie: owner.cookie });
    assert.equal(result.body.user.displayName, 'Owner');
    result = await request('/sharing/collections/mine', {
      method: 'PATCH', body: { name: '  Decks da família  ' }, cookie: owner.cookie,
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.collectionName, 'Decks da família');
    result = await request('/sharing/collections/mine', {
      method: 'PATCH', body: { name: '' }, cookie: owner.cookie,
    });
    assert.equal(result.status, 400);
    await db.run('INSERT INTO cards (id, name, passcode) VALUES (1, ?, ?)', ['Shared Card', '12345678']);

    result = await request('/decks', { method: 'POST', body: { name: 'Shared Deck' }, cookie: owner.cookie });
    assert.equal(result.status, 201);
    const deckId = result.body.deck.id;
    result = await request('/sets', { method: 'POST', body: { name: 'Shared Set' }, cookie: owner.cookie });
    assert.equal(result.status, 201);
    const setCode = result.body.set.set_code;

    assert.equal((await request('/decks', { cookie: member.cookie, ownerId: owner.id })).status, 403);
    assert.equal((await request(`/decks/${deckId}`, { cookie: outsider.cookie, ownerId: owner.id })).status, 403);
    assert.equal((await request('/sharing/collections', { cookie: member.cookie })).body.collections.length, 1);

    result = await request('/sharing/invites', { method: 'POST', cookie: owner.cookie });
    assert.equal(result.status, 201);
    const token = result.body.token;
    assert.equal((await request(`/sharing/invites/${token}`, { cookie: member.cookie })).body.invite.ownerId, owner.id);
    assert.equal((await request(`/sharing/invites/${token}/accept`, { method: 'POST', cookie: member.cookie })).status, 200);
    assert.equal((await request(`/sharing/invites/${token}/accept`, { method: 'POST', cookie: outsider.cookie })).status, 404);
    result = await request('/sharing/collections', { cookie: member.cookie });
    assert.equal(result.body.collections.length, 2);
    assert.equal(result.body.collections[1].collectionName, 'Decks da família');
    assert.equal(result.body.collections[1].ownerName, 'Owner');
    result = await request('/sharing/collections/mine', {
      method: 'PATCH', body: { name: 'Minha coleção nova' }, cookie: member.cookie, ownerId: owner.id,
    });
    assert.equal(result.status, 200);
    assert.equal((await request('/sharing/collections', { cookie: member.cookie })).body.collections[1].collectionName, 'Decks da família');

    result = await request(`/decks/${deckId}/cards`, {
      method: 'POST', body: { cardId: 1 }, cookie: member.cookie, ownerId: owner.id,
    });
    assert.equal(result.status, 200);
    result = await request(`/sets/${setCode}/cards`, {
      method: 'POST', body: { cardId: 1 }, cookie: member.cookie, ownerId: owner.id,
    });
    assert.equal(result.status, 200);
    result = await request('/collection/cards', {
      method: 'POST', body: { cardId: 1 }, cookie: member.cookie, ownerId: owner.id,
    });
    assert.equal(result.status, 201);
    assert.equal((await request('/collection', { cookie: owner.cookie })).body.cards.length, 1);
    assert.equal((await request('/collection', { cookie: outsider.cookie })).body.cards.length, 0);
    assert.equal((await request('/sets', { cookie: member.cookie, ownerId: owner.id })).body.sets.length, 1);
    assert.equal((await request('/decks', { cookie: member.cookie, ownerId: owner.id })).body.decks.length, 1);
    assert.equal((await request('/sharing/members', { cookie: member.cookie })).body.members.length, 0);

    assert.equal((await request(`/sharing/members/${member.id}`, { method: 'DELETE', cookie: owner.cookie })).status, 200);
    assert.equal((await request('/collection', { cookie: member.cookie, ownerId: owner.id })).status, 403);
    assert.equal((await request('/decks', { cookie: member.cookie })).body.decks.length, 0);
  } finally {
    if (listening) await new Promise((resolve) => server.close(resolve));
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
