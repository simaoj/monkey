# Monkey no Mac mini

O deploy padrão é **nativo**, com LaunchDaemons do macOS: backend, frontend
compilado e RapidOCR iniciam no boot, mesmo sem login gráfico. Não depende do
Docker Desktop. É necessário instalar Homebrew, Node.js 20+ e `uv`. O script
instala Python 3.12 para o OCR com `uv`.

## Aplicação

```sh
brew install node@20 uv cloudflared
git clone https://github.com/simaoj/monkey.git ~/apps/monkey
cd ~/apps/monkey
PATH="$(brew --prefix node@20)/bin:$PATH" ./deploy-mac.sh
```

O script pede `sudo` para instalar os plists em `/Library/LaunchDaemons`, mas
roda os serviços sob o seu usuário. Ele espera `/health` responder 200 e
valida o OCR antes de registrar os serviços. Não o execute com `sudo`.
O banco fica em `backend/data/`; o segredo fica em `.env.production` e ambos
são ignorados pelo Git. Para recomendações de IA, configure
`OPENROUTER_API_KEY` no arquivo privado. Após criar as contas, altere
`SIGNUP_ENABLED=false` e reinicie o backend com
`sudo launchctl kickstart -k system/com.simao.monkey.backend`.

Para ver o estado e os logs:

```sh
sudo launchctl print system/com.simao.monkey.backend
sudo launchctl print system/com.simao.monkey.ocr
tail -n 80 ~/Library/Logs/Monkey/{backend,ocr}.error.log
curl -fsS http://127.0.0.1:3000/health
```

**FileVault:** após um desligamento completo ou falta de energia, o Mac pode
exigir desbloqueio do disco antes de iniciar o macOS. Nenhum daemon pode
funcionar antes desse desbloqueio. Depois que o sistema iniciar, não é
necessário entrar na sessão gráfica.

## Cloudflare Tunnel

Crie um túnel remotamente gerenciado `monkey` e configure o hostname
`monkey.simao.dev` com origem **`http://127.0.0.1:3000`**. Confirme que o DNS
aponta para o túnel e não existe registro conflitante.

Salve o token em `~/apps/monkey/secrets/tunnel-token` (modo 600), sem enviá-lo
ao GitHub ou colá-lo em mensagens. Execute `./deploy-mac.sh` novamente; ele
detecta o token e instala também o daemon do túnel. Para conferir:

```sh
mkdir -p secrets
chmod 700 secrets
# Salve o token no arquivo secrets/tunnel-token por um meio seguro.
chmod 600 secrets/tunnel-token
PATH="$(brew --prefix node@20)/bin:$PATH" ./deploy-mac.sh
sudo launchctl print system/com.simao.monkey.tunnel
curl -fsS https://monkey.simao.dev/health
```

O Cloudflare MCP precisa de Zone Read, DNS Edit e Tunnel Read/Write para
criar a rota via API. O HTTPS público termina na Cloudflare.

## Alternativa Docker Desktop

Para uso **após o login**, `./deploy-mac-docker.sh` mantém o Compose. Nesse
modo o túnel usa `http://frontend:80` e o serviço não inicia antes do login.
Não execute os dois modos ao mesmo tempo: eles usam bancos de dados distintos.
