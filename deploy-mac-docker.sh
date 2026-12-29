#!/usr/bin/env bash
# Docker Desktop alternative: starts only after the macOS user logs in.
set -euo pipefail

cd "$(dirname "$0")"
compose=(docker compose -f compose.production.yml)

if ! command -v docker >/dev/null 2>&1; then
  echo "Instale o Docker Desktop e inicie-o antes de executar este script." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1 || ! docker info >/dev/null 2>&1; then
  echo "O Docker Desktop precisa estar em execução com Docker Compose disponível." >&2
  exit 1
fi
if ! command -v openssl >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1; then
  echo "Este script precisa de openssl e curl." >&2
  exit 1
fi

umask 077
if [[ ! -e .env.production ]]; then
  printf 'AUTH_SECRET=%s\nSIGNUP_ENABLED=true\nCARD_LANGUAGE=pt\n' \
    "$(openssl rand -hex 48)" > .env.production
  echo "Configuração privada criada em .env.production."
fi
if [[ ! -f .env.production ]] || ! grep -Eq '^AUTH_SECRET=.{32,}$' .env.production; then
  echo "Configure AUTH_SECRET com pelo menos 32 caracteres em .env.production." >&2
  exit 1
fi
chmod 600 .env.production

echo "Construindo e iniciando frontend, backend e OCR..."
"${compose[@]}" up -d --build frontend backend recognizer

echo "Aguardando o OCR e a API ficarem saudáveis..."
healthy=false
for ((attempt = 1; attempt <= 40; attempt++)); do
  if curl --silent --fail --max-time 5 --output /dev/null http://127.0.0.1:8080/health; then
    healthy=true
    break
  fi
  sleep 3
done
if [[ "$healthy" != true ]]; then
  echo "A API não ficou saudável. Verifique os serviços e os logs:" >&2
  "${compose[@]}" ps >&2
  "${compose[@]}" logs --tail=30 backend recognizer >&2
  exit 1
fi

echo "Aplicação saudável em http://127.0.0.1:8080"
if [[ -s secrets/tunnel-token ]]; then
  chmod 600 secrets/tunnel-token
  echo "Iniciando Cloudflare Tunnel..."
  docker compose --profile tunnel -f compose.production.yml up -d cloudflared
  echo "Verifique https://monkey.simao.dev/health após configurar a rota do túnel."
else
  echo "Cloudflare ainda não configurado. Crie um túnel para monkey.simao.dev"
  echo "com origem http://frontend:80 e salve o token em secrets/tunnel-token."
  echo "Depois, execute ./deploy-mac.sh novamente."
fi
