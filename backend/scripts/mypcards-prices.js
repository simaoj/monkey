#!/usr/bin/env node
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import fetch from 'node-fetch';

const API_BASE = process.env.MYPCARDS_API || 'https://mypcards.com/api/v1';
const API_TOKEN = process.env.MYPCARDS_TOKEN || '';
const DEFAULT_DELAY_MS = API_TOKEN ? 1100 : 6500;

const args = process.argv.slice(2);
const getArg = (key) => args.find((a) => a.startsWith(`--${key}=`))?.split('=')[1];
const inputPath = getArg('in') || 'scripts/sample-cards.csv';
const outputPath = getArg('out') || 'scripts/mypcards-prices.json';
const delayMs = Number(getArg('delay')) || DEFAULT_DELAY_MS;

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    const row = {};
    header.forEach((key, i) => (row[key] = (cells[i] || '').trim()));
    return row;
  });
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function normalizeCode(value) {
  return String(value || '').toUpperCase().replace(/-[A-Z]{2}(?=\d)/, '-');
}

function pickBest(products, setCode) {
  if (!products || products.length === 0) return null;
  const target = normalizeCode(setCode);
  if (target) {
    const codeMatch = products.find((p) => normalizeCode(p.card_code) === target);
    if (codeMatch) return codeMatch;
  }
  const withPrice = products.find((p) => p.min_price != null);
  return withPrice || products[0];
}

function formatBRL(value) {
  if (value == null) return '—';
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  } catch {
    return `BRL ${Number(value).toFixed(2)}`;
  }
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchCard(name) {
  const url = `${API_BASE}/yugioh/carta/${encodeURIComponent(name)}`;
  const headers = { Accept: 'application/json' };
  if (API_TOKEN) headers['X-Api-Token'] = API_TOKEN;
  const response = await fetch(url, { timeout: 15000, headers });
  if (response.status === 404) return { products: [], status: 404 };
  if (response.status === 403 && response.headers.get('cf-mitigated') === 'challenge') {
    const err = new Error('Cloudflare bloqueou a chamada. Configure MYPCARDS_TOKEN com um token válido.');
    err.cloudflare = true;
    throw err;
  }
  if (!response.ok) {
    throw new Error(`MYP Cards ${response.status}`);
  }
  const data = await response.json();
  return { products: data?.cards || [], status: response.status };
}

async function main() {
  const absInput = path.resolve(inputPath);
  if (!fs.existsSync(absInput)) {
    console.error(`CSV não encontrado: ${absInput}`);
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(absInput, 'utf8'));
  if (rows.length === 0) {
    console.error('CSV vazio ou sem cabeçalho (esperado: name,set_code).');
    process.exit(1);
  }

  console.log(`Fonte: MYP Cards (${API_BASE})`);
  console.log(`Token: ${API_TOKEN ? 'presente' : 'ausente'} · delay: ${delayMs}ms`);
  console.log(`Processando ${rows.length} carta(s) de ${inputPath}\n`);

  const results = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const name = row.name || row.nome || '';
    const setCode = row.set_code || row.code || '';
    if (!name) {
      console.log(`[${i + 1}/${rows.length}] (sem nome) → ignorado`);
      continue;
    }
    try {
      const { products } = await fetchCard(name);
      const best = pickBest(products, setCode);
      if (!best) {
        console.log(`[${i + 1}/${rows.length}] ${name} → sem resultado`);
        results.push({ name, set_code: setCode || null, matched: false });
      } else {
        const price = best.min_price != null ? Number(best.min_price) : null;
        console.log(`[${i + 1}/${rows.length}] ${name} → ${formatBRL(price)}${best.min_price_condition ? ` (${best.min_price_condition})` : ''}`);
        results.push({
          name,
          set_code: setCode || null,
          matched: true,
          mypcards_card_code: best.card_code || null,
          min_price: price,
          currency: 'BRL',
          min_price_condition: best.min_price_condition || null,
          mypcards_url: best.link || null,
          mypcards_internal_code: best.internal_code ?? null,
          fetched_at: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.log(`[${i + 1}/${rows.length}] ${name} → erro: ${err.message}`);
      results.push({ name, set_code: setCode || null, matched: false, error: err.message });
      if (err.cloudflare) break;
    }
    if (i < rows.length - 1) await sleep(delayMs);
  }

  const payload = {
    source: 'MYP Cards',
    attribution: 'Preços por MYP Cards (https://mypcards.com).',
    generated_at: new Date().toISOString(),
    api_base: API_BASE,
    total: results.length,
    with_price: results.filter((r) => r.min_price != null).length,
    results,
  };
  fs.writeFileSync(path.resolve(outputPath), JSON.stringify(payload, null, 2));
  console.log(`\nResultados: ${payload.with_price}/${payload.total} com preço.`);
  console.log(`Saída: ${outputPath}`);
  console.log('Atribuição obrigatória: Preços por MYP Cards (https://mypcards.com).');
}

main().catch((err) => {
  console.error('Falhou:', err.message);
  process.exit(1);
});
