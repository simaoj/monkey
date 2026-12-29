import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import * as z from 'zod/v4';
import { authenticateMcp } from './mcpAuth.js';
import { registerDeck, verifyCards } from './deckImport.js';

const result = (data) => ({
  content: [{ type: 'text', text: JSON.stringify(data) }],
  structuredContent: data,
});

const handler = createMcpHandler(({ authInfo }) => {
  const userId = Number(authInfo?.clientId);
  const server = new McpServer({
    name: 'monkey-decks',
    version: '1.0.0',
    instructions: 'Verifique cartas em lote e peça confirmação explícita antes de cadastrar o deck e as cópias no acervo.',
  });
  server.registerTool('verify_cards', {
    title: 'Verificar cartas em lote',
    description: 'Procura em lote candidatos por nome ou código. Devolve resultados para revisão; nunca cadastra no deck nem no acervo.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    inputSchema: z.object({
      cards: z.array(z.object({
        name: z.string().max(120).optional(),
        passcode: z.string().regex(/^\d{1,10}$/).optional(),
      })).min(1).max(90),
    }),
  }, async ({ cards }) => result({ results: await verifyCards(cards) }));

  server.registerTool('register_deck_bulk', {
    title: 'Cadastrar deck e acervo em lote',
    description: 'Após revisão e aprovação do usuário, cria um deck e adiciona todas as cartas ao deck e ao acervo de quem possui o token MCP. importId UUID evita duplicação em tentativas repetidas. UNKNOWN só se o usuário aceitou edição desconhecida.',
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: z.object({
      name: z.string().min(1).max(100),
      description: z.string().max(1000).optional(),
      importId: z.string().uuid(),
      confirmed: z.literal(true).describe('A lista inteira e as edições UNKNOWN foram confirmadas pelo usuário.'),
      cards: z.array(z.object({
        passcode: z.string().regex(/^\d{1,10}$/),
        quantity: z.number().int().min(1).max(3),
        section: z.enum(['main', 'extra', 'side']),
        setCode: z.string().min(2).max(30).describe('Código da edição física ou UNKNOWN, se aprovado pelo usuário.'),
        rarity: z.string().max(80).optional(),
      })).min(1).max(90),
    }),
  }, async (input) => result(await registerDeck(userId, input)));
  return server;
});

const nodeHandler = toNodeHandler(handler);

export const mcpRoute = [
  authenticateMcp,
  (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    Promise.resolve(nodeHandler(req, res, req.body)).catch(next);
  },
];
