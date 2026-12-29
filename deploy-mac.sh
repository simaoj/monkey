#!/usr/bin/env bash
# Native macOS services start at boot, without Docker Desktop or a GUI login.
set -euo pipefail

if [[ "$(uname -s)" != Darwin ]]; then
  echo "Este instalador requer macOS." >&2
  exit 1
fi
if [[ "$(id -u)" == 0 ]]; then
  echo "Execute como seu usuário normal; o script pedirá sudo apenas para o launchd." >&2
  exit 1
fi

root="$(cd "$(dirname "$0")" && pwd -P)"
user="$(id -un)"
home="$HOME"
logs="$home/Library/Logs/Monkey"
token="$root/secrets/tunnel-token"

for tool in node npm uv openssl curl; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "Falta $tool. Instale Node.js 20+ e uv antes de continuar." >&2
    exit 1
  fi
done
if (( $(node -p 'Number(process.versions.node.split(".")[0])') < 20 )); then
  echo "Node.js 20 ou superior é necessário." >&2
  exit 1
fi

node="$(command -v node)"
umask 077
if [[ ! -e "$root/.env.production" ]]; then
  printf 'AUTH_SECRET=%s\nSIGNUP_ENABLED=true\nCARD_LANGUAGE=pt\n' \
    "$(openssl rand -hex 48)" > "$root/.env.production"
  echo "Configuração privada criada em .env.production."
fi
if [[ ! -f "$root/.env.production" ]] || ! grep -Eq '^AUTH_SECRET=.{32,}$' "$root/.env.production"; then
  echo "Configure AUTH_SECRET com pelo menos 32 caracteres em .env.production." >&2
  exit 1
fi
chmod 600 "$root/.env.production"

echo "Instalando dependências e compilando o frontend..."
(cd "$root/backend" && npm ci --omit=dev)
(cd "$root/frontend" && npm ci && npm run build)
(cd "$root/recognizer" && uv python install 3.12 && uv sync --python 3.12 --extra container --no-dev)
python="$root/recognizer/.venv/bin/python"
uv pip install --python "$python" 'gunicorn>=23,<28'
gunicorn="$root/recognizer/.venv/bin/gunicorn"

echo "Validando o RapidOCR antes de instalar os serviços..."
MONKEY_OCR_ENGINES=rapidocr MONKEY_REGIONS_PATH="$root/recognizer/regions.yaml" \
  "$python" -c 'from monkey_recognizer.app import create_app; r = create_app().test_client().get("/health"); assert r.status_code == 200 and any(e["available"] and e["name"] == "rapidocr" for e in r.json["engines"])'

mkdir -p "$logs" "$root/backend/data" "$root/backend/public/card-images"
tmpdir="$(mktemp -d)"
trap 'rm -f "$tmpdir"/com.simao.monkey.*.plist; rmdir "$tmpdir"' EXIT

cloudflared=""
if [[ -s "$token" ]]; then
  chmod 600 "$token"
  if ! command -v cloudflared >/dev/null 2>&1; then
    echo "Instale cloudflared para iniciar o túnel no boot." >&2
    exit 1
  fi
  cloudflared="$(command -v cloudflared)"
fi

"$python" - "$tmpdir" "$root" "$user" "$home" "$logs" "$node" "$gunicorn" "$cloudflared" <<'PY'
import plistlib
import sys
from pathlib import Path

out, root, user, home, logs, node, gunicorn, cloudflared = sys.argv[1:]
root = Path(root)

def write(name, args, cwd, env):
    label = f"com.simao.monkey.{name}"
    payload = {
        "Label": label,
        "ProgramArguments": args,
        "WorkingDirectory": str(cwd),
        "UserName": user,
        "RunAtLoad": True,
        "KeepAlive": True,
        "ThrottleInterval": 10,
        "EnvironmentVariables": {"HOME": home, "PATH": "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin", **env},
        "StandardOutPath": str(Path(logs) / f"{name}.log"),
        "StandardErrorPath": str(Path(logs) / f"{name}.error.log"),
    }
    (Path(out) / f"{label}.plist").write_bytes(plistlib.dumps(payload))

write("ocr", [
    gunicorn, "--bind", "127.0.0.1:5001", "--workers", "1", "--timeout", "120",
    "monkey_recognizer.app:create_app()",
], root / "recognizer", {
    "MONKEY_OCR_ENGINES": "rapidocr",
    "MONKEY_REGIONS_PATH": str(root / "recognizer/regions.yaml"),
})
write("backend", [node, str(root / "backend/src/index.js")], root / "backend", {
    "NODE_ENV": "production",
    "HOST": "127.0.0.1",
    "PORT": "3000",
    "DB_PATH": str(root / "backend/data/cards.db"),
    "RECOGNIZER_URL": "http://127.0.0.1:5001",
    "CORS_ORIGIN": "https://monkey.simao.dev",
    "FRONTEND_DIST_DIR": str(root / "frontend/dist"),
    "ENV_FILE": str(root / ".env.production"),
})
if cloudflared:
    write("tunnel", [
        cloudflared, "tunnel", "--no-autoupdate", "run",
        "--token-file", str(root / "secrets/tunnel-token"),
    ], root, {})
PY

echo "Instalando LaunchDaemons (pedirá senha de administrador)..."
sudo -v
for label in com.simao.monkey.ocr com.simao.monkey.backend com.simao.monkey.tunnel; do
  source="$tmpdir/$label.plist"
  [[ -f "$source" ]] || continue
  destination="/Library/LaunchDaemons/$label.plist"
  if sudo launchctl print "system/$label" >/dev/null 2>&1; then
    sudo launchctl bootout "system/$label"
  fi
  sudo install -o root -g wheel -m 644 "$source" "$destination"
  sudo launchctl bootstrap system "$destination"
  echo "$label ativo no boot."
done

echo "Aguardando OCR e API..."
healthy=false
for ((attempt = 1; attempt <= 40; attempt++)); do
  if curl --silent --fail --max-time 5 --output /dev/null http://127.0.0.1:3000/health; then
    healthy=true
    break
  fi
  sleep 3
done
if [[ "$healthy" != true ]]; then
  echo "A API não ficou saudável. Veja os logs em $logs." >&2
  exit 1
fi
echo "Monkey saudável em http://127.0.0.1:3000 e configurado para iniciar antes do login."
if [[ -z "$cloudflared" ]]; then
  echo "Para publicar monkey.simao.dev, configure o túnel com origem http://127.0.0.1:3000,"
  echo "salve seu token em secrets/tunnel-token e execute este script novamente."
fi
