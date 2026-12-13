#!/usr/bin/env bash
# Local Postgres helper. Uses PG_BIN if set, otherwise pg_ctl from PATH.
# Data lives in ./.pgdata (git-ignored). Port 5433 so it never fights a system server.
set -euo pipefail
DATA="$(cd "$(dirname "$0")/.." && pwd)/.pgdata"
PORT="${PGPORT:-5433}"
BIN="${PG_BIN:-$(dirname "$(command -v pg_ctl || echo /usr/lib/postgresql/14/bin/pg_ctl)")}"
export LD_LIBRARY_PATH="${PG_LIB:-$BIN/../lib}:${LD_LIBRARY_PATH:-}"

case "${1:-start}" in
  start)
    if [ ! -d "$DATA" ]; then
      "$BIN/initdb" -D "$DATA" -U touch --pwfile=<(echo touch) -E UTF8 --locale=C >/dev/null
    fi
    if "$BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
      echo "postgres already running on $PORT"
    else
      "$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=127.0.0.1" -l "$DATA/server.log" start
    fi
    psql "postgresql://touch:touch@127.0.0.1:$PORT/postgres" -tc "SELECT 1 FROM pg_database WHERE datname='touch'" | grep -q 1 \
      || psql "postgresql://touch:touch@127.0.0.1:$PORT/postgres" -c "CREATE DATABASE touch"
    echo "ready: postgresql://touch:touch@127.0.0.1:$PORT/touch"
    ;;
  stop)
    "$BIN/pg_ctl" -D "$DATA" stop || true
    ;;
  constraints)
    psql "postgresql://touch:touch@127.0.0.1:$PORT/touch" -v ON_ERROR_STOP=1 -f "$(dirname "$0")/../prisma/sql/booking_slot_unique.sql"
    ;;
  *)
    echo "usage: scripts/db.sh [start|stop|constraints]"; exit 1;;
esac
