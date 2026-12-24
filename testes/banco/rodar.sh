#!/usr/bin/env bash
# Uso: rodar.sh [arquivos sem .sql]; sem nada, roda todos.
# Sobe um Postgres temporário só para o teste, roda tudo e apaga no fim. Não acessa produção.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"; AQUI="$RAIZ/testes/banco"
BIN="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; TMP="$(mktemp -d)"; PORTA=55432
COMO=(); if [ "$(id -u)" = 0 ]; then chown postgres "$TMP"; COMO=(runuser -u postgres --); fi
fim() { "${COMO[@]}" "$BIN/pg_ctl" -D "$TMP/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap fim EXIT
"${COMO[@]}" "$BIN/initdb" -D "$TMP/d" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
"${COMO[@]}" "$BIN/pg_ctl" -D "$TMP/d" -o "-p $PORTA -k $TMP -c listen_addresses=" -l "$TMP/log" -w start >/dev/null
TODOS="02_testes 03_testes_indicadores 04_testes_lia 05_testes_lia_gestao 06_testes_lia_envio 07_testes_lia_crescimento 08_testes_lia_aprovar 09_testes_lia_responde 10_testes_lia_autorizar 11_testes_lia_perguntas 12_testes_auditoria 13_testes_lia_cuida 14_testes_lia_executa"
for t in ${*:-$TODOS}; do # cada arquivo de teste começa num banco vazio
  psql -h "$TMP" -p "$PORTA" -U postgres -q -c "drop database if exists teste" -c "create database teste" 2>/dev/null
  psql -h "$TMP" -p "$PORTA" -U postgres -q -c "drop role if exists anon" -c "drop role if exists authenticated" -c "drop role if exists service_role" 2>/dev/null
  psql -h "$TMP" -p "$PORTA" -U postgres -d teste -q -v ON_ERROR_STOP=1 -v raiz="$RAIZ" -o /dev/null \
    -f "$AQUI/00_base.sql" -f "$AQUI/01_funcoes_producao.sql" -f "$AQUI/$t.sql" 2>&1 | sed -E 's/^.*NOTICE:  //'
done
echo "Banco: tudo certo."
