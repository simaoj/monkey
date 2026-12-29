import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import express from 'express';

test('remote MCP requires a per-user bearer key and imports verified cards once', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'monkey-mcp-'));
  process.env.DB_PATH = path.join(directory, 'cards.db');
  const { db } = await import('../src/db.js');
  const { newMcpToken, hashMcpToken } = await import('../src/mcpAuth.js');
  const { mcpRoute } = await import('../src/mcp.js');
  const { verifyCards, registerDeck } = await import('../src/deckImport.js');
  const { ygoprodeck } = await import('../src/ygoprodeck.js');
  const originalSearch = ygoprodeck.searchByNameMultiple;
  const app = express();
  app.use(express.json());
  app.all('/mcp', mcpRoute);
  const server = createServer(app);

  try {
    await db.init();
    const userId = (await db.run('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      ['Player', 'player@example.com', 'unused'])).id;
    const otherUserId = (await db.run('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      ['Other', 'other@example.com', 'unused'])).id;
    const token = newMcpToken();
    await db.run('INSERT INTO mcp_tokens (token_hash, user_id, label) VALUES (?, ?, ?)',
      [hashMcpToken(token), userId, 'test']);
    await db.upsertCard({ name: 'Test Card A', passcode: '12345678' });
    await db.upsertCard({ name: 'Test Card B', passcode: '87654321' });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/mcp`;

    const call = (method, params, authorization, origin) => fetch(base, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        ...(authorization ? { Authorization: `Bearer ${authorization}` } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) }),
    });
    const readRpc = async (response) => {
      const body = await response.text();
      return JSON.parse(body.startsWith('event:') ? body.split('\n').find((line) => line.startsWith('data: ')).slice(6) : body);
    };
    assert.equal((await call('tools/list')).status, 401);
    assert.equal((await call('tools/list', null, token, 'https://evil.example')).status, 403);
    assert.equal((await call('tools/list', null, 'monkey_mcp_invalid')).status, 401);
    const toolsResponse = await call('tools/list', null, token);
    assert.equal(toolsResponse.status, 200);
    const toolsBody = await readRpc(toolsResponse);
    assert.deepEqual(toolsBody.result.tools.map((item) => item.name), ['verify_cards', 'register_deck_bulk']);

    const matches = await verifyCards([
      { name: 'Test Card A' },
      { name: 'Unclear Card' },
    ], {
      searchByNameMultiple: async (name) => name === 'Test Card A'
        ? [{ name, passcode: '12345678', type: 'Monster', printings: [] }]
        : [{ name: 'Different Name', passcode: '87654321', type: 'Monster', printings: [] }],
    });
    assert.deepEqual(matches.map((item) => item.status), ['verified', 'review']);
    ygoprodeck.searchByNameMultiple = async (name) => [
      { name: name === 'Unclear Card' ? 'Different Name' : name, passcode: '12345678', type: 'Monster', printings: [] },
    ];
    const batch = await call('tools/call', {
      name: 'verify_cards',
      arguments: { cards: [{ name: 'Test Card A' }, { name: 'Unclear Card' }] },
    }, token);
    assert.deepEqual((await readRpc(batch)).result.structuredContent.results.map((entry) => entry.status),
      ['verified', 'review']);

    const input = {
      name: 'Deck pela foto',
      importId: crypto.randomUUID(),
      confirmed: true,
      cards: [
        { passcode: '12345678', quantity: 2, section: 'main', setCode: 'UNKNOWN' },
        { passcode: '87654321', quantity: 1, section: 'extra', setCode: 'ABC-001' },
      ],
    };
    const response = await call('tools/call', { name: 'register_deck_bulk', arguments: input }, token);
    assert.equal(response.status, 200);
    const result = await readRpc(response);
    assert.equal(result.result.isError, undefined, JSON.stringify(result));
    assert.equal(result.result.structuredContent.deck.name, input.name);
    assert.equal(result.result.structuredContent.replayed, false);
    const replay = await call('tools/call', { name: 'register_deck_bulk', arguments: input }, token);
    assert.equal((await readRpc(replay)).result.structuredContent.replayed, true);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM decks WHERE user_id = ?', [userId])).n, 1);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM decks WHERE user_id = ?', [otherUserId])).n, 0);
    assert.equal((await db.get(
      'SELECT quantity FROM collection_printings WHERE user_id = ? AND printing_id = (SELECT id FROM card_printings WHERE set_code = ?)',
      [userId, 'UNKNOWN']
    )).quantity, 2);
    await assert.rejects(
      registerDeck(userId, { ...input, cards: [{ ...input.cards[0], quantity: 1 }] }),
      /importId já usado/
    );

    await db.run(`
      CREATE TRIGGER test_fail_import BEFORE INSERT ON collection_printings
      WHEN (SELECT set_code FROM card_printings WHERE id = NEW.printing_id) = 'FAIL-001'
      BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END
    `);
    await assert.rejects(
      registerDeck(userId, { ...input, importId: crypto.randomUUID(),
        cards: [{ ...input.cards[0], setCode: 'FAIL-001' }] }),
      /simulated write failure/
    );
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM decks WHERE user_id = ?', [userId])).n, 1);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM card_printings WHERE set_code = ?', ['FAIL-001'])).n, 0);
    await db.run('DROP TRIGGER test_fail_import');

    await assert.rejects(
      registerDeck(userId, { ...input, importId: crypto.randomUUID(), cards: [
        ...input.cards, { passcode: '99999999', quantity: 1, section: 'main', setCode: 'UNKNOWN' },
      ] }, db, { searchByPasscode: async () => null }),
      /nada foi cadastrado/
    );
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM decks WHERE user_id = ?', [userId])).n, 1);
    await db.run('UPDATE mcp_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = ?', [hashMcpToken(token)]);
    assert.equal((await call('tools/list', null, token)).status, 401);
  } finally {
    ygoprodeck.searchByNameMultiple = originalSearch;
    await new Promise((resolve) => server.close(resolve));
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
