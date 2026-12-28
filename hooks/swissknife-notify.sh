#!/bin/bash
# Uso: swissknife-notify.sh <start|stop|attention>
# Inoltra l'evento (con il JSON che Claude Code passa su stdin) a SwissKnifeBot;
# silenzioso se il bot non e' in esecuzione.
curl -s -m 2 -X POST "http://127.0.0.1:${CLAUDE_HOOK_PORT:-8787}/?event=$1" \
  -H 'Content-Type: application/json' --data-binary @- >/dev/null 2>&1 || true
exit 0
