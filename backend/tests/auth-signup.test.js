import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import express from 'express';

test('SIGNUP_ENABLED controls new accounts without disabling signin', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'monkey-signup-'));
  process.env.DB_PATH = path.join(directory, 'cards.db');
  process.env.AUTH_SECRET = 'test-only-auth-secret-with-at-least-32-characters';
  const { db } = await import('../src/db.js');
  const { default: authRouter } = await import('../src/routes/auth.js');
  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRouter);
  const server = createServer(app);

  try {
    await db.init();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api/auth`;
    const signup = {
      name: 'Player',
      email: 'player@example.com',
      password: 'safe-test-password',
    };

    process.env.SIGNUP_ENABLED = 'true';
    let response = await fetch(`${base}/config`);
    assert.deepEqual(await response.json(), { signupEnabled: true });
    response = await fetch(`${base}/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(signup),
    });
    assert.equal(response.status, 201);

    process.env.SIGNUP_ENABLED = 'false';
    response = await fetch(`${base}/config`);
    assert.deepEqual(await response.json(), { signupEnabled: false });
    response = await fetch(`${base}/signup`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...signup, email: 'another@example.com' }),
    });
    assert.equal(response.status, 403);
    assert.equal((await db.get('SELECT COUNT(*) AS count FROM users')).count, 1);

    response = await fetch(`${base}/signin`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: signup.email, password: signup.password }),
    });
    assert.equal(response.status, 200);
    assert.ok(response.headers.get('set-cookie')?.includes('HttpOnly'));
  } finally {
    delete process.env.SIGNUP_ENABLED;
    await new Promise((resolve) => server.close(resolve));
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
