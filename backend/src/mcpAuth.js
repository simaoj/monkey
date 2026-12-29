import crypto from 'node:crypto';
import { db } from './db.js';

const PREFIX = 'monkey_mcp_';

export function newMcpToken() {
  return `${PREFIX}${crypto.randomBytes(32).toString('base64url')}`;
}

export function hashMcpToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function authenticateMcp(req, res, next) {
  const host = String(req.headers.host || '').split(':')[0].toLowerCase();
  const allowedHosts = new Set(['127.0.0.1', 'localhost', process.env.MCP_PUBLIC_HOST || 'monkey.simao.dev']);
  const origin = req.headers.origin;
  const allowedOrigin = `https://${process.env.MCP_PUBLIC_HOST || 'monkey.simao.dev'}`;
  if (!allowedHosts.has(host) || (origin && origin !== allowedOrigin)) {
    return res.status(403).json({ error: 'MCP origin not allowed' });
  }

  const match = /^Bearer (monkey_mcp_[A-Za-z0-9_-]{43})$/.exec(req.headers.authorization || '');
  if (!match) {
    return res.status(401).set('WWW-Authenticate', 'Bearer realm="monkey-mcp"').json({ error: 'MCP token required' });
  }
  try {
    const row = await db.get(
      'SELECT user_id FROM mcp_tokens WHERE token_hash = ? AND revoked_at IS NULL',
      [hashMcpToken(match[1])]
    );
    if (!row) {
      return res.status(401).set('WWW-Authenticate', 'Bearer realm="monkey-mcp"').json({ error: 'Invalid MCP token' });
    }
    req.auth = { token: match[1], clientId: String(row.user_id), scopes: ['decks:write'] };
    next();
  } catch (error) {
    next(error);
  }
}
