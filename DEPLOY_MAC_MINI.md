# Monkey no Mac mini

Requer Docker Desktop e pelo menos 4 GB de memória disponíveis para Docker.
A imagem de produção do OCR usa RapidOCR no Linux, inclusive em Apple Silicon.
O frontend expõe `127.0.0.1:8080` apenas no Mac mini; backend e OCR ficam na
rede interna do Compose.

## Aplicação

```sh
git clone https://github.com/simaoj/monkey.git ~/apps/monkey
cd ~/apps/monkey
./deploy-mac.sh
```

O script espera `/health` responder com status 200 e reconhecedor saudável.
O segredo e os volumes `monkey-data` e `monkey-images` persistem entre execuções;
não use `docker compose down -v`. Para recomendações de IA, configure
`OPENROUTER_API_KEY` em `.env.production`, nunca no GitHub. Depois de criar as
contas desejadas, altere `SIGNUP_ENABLED=false` e recrie o backend.

## Cloudflare Tunnel

Crie um túnel remotamente gerenciado `monkey` e configure o hostname
`monkey.simao.dev` com origem **`http://frontend:80`**. Esse nome é resolvido
pelo `cloudflared` na rede interna do Compose. Confirme que o DNS aponta para
o túnel e não existe registro conflitante.

Salve o token em `~/apps/monkey/secrets/tunnel-token` (modo 600), sem enviá-lo
ao GitHub ou colá-lo em mensagens. Execute `./deploy-mac.sh` novamente; ele
detecta o token e inicia o conector. Para conferir:

```sh
mkdir -p secrets
chmod 700 secrets
chmod 600 secrets/tunnel-token
docker compose --profile tunnel -f compose.production.yml ps
curl -fsS https://monkey.simao.dev/health
```

O Cloudflare MCP precisa de Zone Read, DNS Edit e Tunnel Read/Write para
criar a rota via API. O HTTPS público termina na Cloudflare.
