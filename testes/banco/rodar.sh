#!/usr/bin/env bash
# Sobe um Postgres temporário só para o teste, roda tudo e apaga no fim. Não acessa produção.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; AQUI="$RAIZ/testes/banco"
BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; TMP="$(mktemp -d)"; PORTA=55432
COMO=(); if [ "$(id -u)" = 0 ]; then chown postgres "$TMP"; COMO=(runuser -u postgres --); fi
fim() { "${COMO[@]}" "$BIN/pg_ctl" -D "$TMP/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap fim EXIT
"${COMO[@]}" "$BIN/initdb" -D "$TMP/d" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
"${COMO[@]}" "$BIN/pg_ctl" -D "$TMP/d" -o "-p $PORTA -k $TMP -c listen_addresses=" -l "$TMP/log" -w start >/dev/null
P=(psql -h "$TMP" -p "$PORTA" -U postgres -q -v ON_ERROR_STOP=1 -v raiz="$RAIZ" -o /dev/null)
"${P[@]}" -f "$AQUI/00_base.sql" -f "$AQUI/01_funcoes_producao.sql" -f "$AQUI/02_testes.sql" 2>&1 | sed -E 's/^.*NOTICE:  //'
echo "Banco: tudo certo."
