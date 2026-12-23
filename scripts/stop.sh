#!/usr/bin/env bash
# Para o serviço web do Porto 3D Procedural iniciado por start.sh.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_FILE="$ROOT/.porto-web.pid"

if [[ ! -f "$PID_FILE" ]]; then
  echo "Nenhum PID registrado em $PID_FILE — o serviço pode não estar em execução."
  exit 0
fi

PID="$(cat "$PID_FILE")"
if kill -0 "$PID" 2>/dev/null; then
  kill "$PID"
  # Aguarda encerramento (até ~5 s) e força se necessário
  for _ in $(seq 1 10); do
    kill -0 "$PID" 2>/dev/null || break
    sleep 0.5
  done
  if kill -0 "$PID" 2>/dev/null; then
    kill -9 "$PID" 2>/dev/null || true
  fi
  echo "Serviço web encerrado (PID $PID)."
else
  echo "Processo PID $PID não está mais ativo."
fi

rm -f "$PID_FILE"