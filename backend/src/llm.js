import fetch from 'node-fetch';

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

export async function chatJson({ system, user, model, temperature = 0.4 }) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const selectedModel = model || process.env.OPENROUTER_MODEL || 'openrouter/auto';
  if (!apiKey) {
    throw new Error('OPENROUTER_API_KEY não configurada no backend.');
  }

  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': process.env.OPENROUTER_REFERER || 'http://localhost',
      'X-Title': 'Monkey Deck Manager',
    },
    body: JSON.stringify({
      model: selectedModel,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    timeout: 60000,
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`OpenRouter falhou (${response.status}): ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('OpenRouter devolveu resposta vazia.');

  try {
    return JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Não foi possível interpretar a resposta JSON do LLM.');
  }
}
