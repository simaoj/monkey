import { promises as fs } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: process.env.ENV_FILE || '.env' });
const [action, email, target] = process.argv.slice(2);
if (!['create', 'revoke'].includes(action) || !email || !target) {
  console.error('Usage: node scripts/mcp-token.js create|revoke user@email /private/path/to/token');
  process.exit(1);
}

const { db } = await import('../src/db.js');
const { newMcpToken, hashMcpToken } = await import('../src/mcpAuth.js');
await db.init();
try {
  const user = await db.get('SELECT id FROM users WHERE email = ? COLLATE NOCASE', [email]);
  if (!user) throw new Error('Usuário não encontrado.');
  if (action === 'create') {
    const token = newMcpToken();
    // No stdout and exclusive creation: never overwrite an existing credential.
    const handle = await fs.open(target, 'wx', 0o600);
    try {
      await handle.writeFile(`${token}\n`);
      await db.run('INSERT INTO mcp_tokens (token_hash, user_id, label) VALUES (?, ?, ?)',
        [hashMcpToken(token), user.id, path.basename(target)]);
    } catch (error) {
      await handle.close();
      await fs.unlink(target);
      throw error;
    }
    await handle.close();
    console.log(`Chave salva em ${target} (não cole em logs ou no Git).`);
  } else {
    const token = (await fs.readFile(target, 'utf8')).trim();
    const hash = hashMcpToken(token);
    // A user cannot revoke another user's key by passing their own email.
    const result = await db.run('UPDATE mcp_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = ? AND user_id = ? AND revoked_at IS NULL',
      [hash, user.id]);
    if (!result.changes) throw new Error('Chave não encontrada para este usuário.');
    console.log('Chave revogada. Apague o arquivo privado manualmente.');
  }
} finally {
  await db.close();
}
