#!/usr/bin/env bash
# Inicia o serviço web do Porto 3D Procedural (build de produção via Vite preview).
# Uso: ./scripts/start.sh [porta]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${1:-4187}"
PID_FILE="$ROOT/.porto-web.pid"
LOG_FILE="$ROOT/.porto-web.log"

if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "Serviço já em execução (PID $(cat "$PID_FILE"), porta $PORT via logs em $LOG_FILE)."
  echo "Use ./scripts/stop.sh antes de iniciar em outra porta."
  exit 1
fi

# Garante build de produção atualizado
if [[ ! -f dist/index.html ]]; then
  echo "Build não encontrado. Executando 'npm run build'..."
  npm run build
fi

if [[ ! -d node_modules ]]; then
  echo "Dependências ausentes. Executando 'npm install'..."
  npm install --no-audit --no-fund
fi

echo "Iniciando serviço web na porta $PORT..."
nohup npx vite preview --host 0.0.0.0 --port "$PORT" --strictPort >"$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"

# Aguarda confirmação de inicialização (até ~15 s)
for i in $(seq 1 30); do
  if curl -fsS "http://localhost:$PORT/" >/dev/null 2>&1; then
    echo "Serviço no ar: http://localhost:$PORT/  (PID $(cat "$PID_FILE"), log: $LOG_FILE)"
    exit 0
  fi
  sleep 0.5
done

echo "Aviso: o serviço foi iniciado (PID $(cat "$PID_FILE")) mas ainda não respondeu em http://localhost:$PORT/."
echo "Verifique o log: $LOG_FILE"