#!/usr/bin/env bash
# Spins up a throwaway local PostgreSQL, applies migrations + seed, runs schema + concurrency tests.
# Needs PostgreSQL server binaries (default /usr/lib/postgresql/16/bin; override with RBN_PG_BIN).
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
BIN="${RBN_PG_BIN:-/usr/lib/postgresql/16/bin}"
WORK="$(mktemp -d)"; PORT="${RBN_PG_PORT:-54329}"
AS=""; if [ "$(id -u)" = "0" ]; then chown postgres "$WORK"; AS="runuser -u postgres --"; fi
cleanup(){ $AS "$BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
$AS "$BIN/initdb" -D "$WORK/data" -A trust -E UTF8 >/dev/null
$AS "$BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
PSQL="$AS $BIN/psql -h $WORK -p $PORT -X -q -v ON_ERROR_STOP=1 -U postgres"
$PSQL -d postgres -c "CREATE DATABASE rbn" >/dev/null
for f in "$HERE"/migrations/*.sql "$HERE"/seed/*.sql; do $PSQL -d rbn -f "$f" >/dev/null; done
echo "migrations + seed applied"
# Export the pristine public catalogue rows as JSON (used by the app-side mapper test)
if [ -n "${RBN_EXPORT_JSON:-}" ]; then
  $PSQL -d rbn -At -c "SELECT json_agg(t) FROM (SELECT * FROM public_products ORDER BY code) t" > "$RBN_EXPORT_JSON"
  chmod a+r "$RBN_EXPORT_JSON" 2>/dev/null || true
fi
$PSQL -d rbn -f "$HERE/tests/schema_tests.sql"
$PSQL -d rbn -f "$HERE/tests/auth_tests.sql"
# catalog_tests first: it asserts that the migrations created no products in those categories, and slug_tests leaves a product behind
$PSQL -d rbn -f "$HERE/tests/catalog_tests.sql"
$PSQL -d rbn -f "$HERE/tests/site_content_tests.sql"
$PSQL -d rbn -f "$HERE/tests/slug_tests.sql"

# Concurrency: 40 parallel inserts must yield 40 distinct, gap-free codes.
for i in $(seq 1 40); do
  $PSQL -d rbn -c "INSERT INTO products (code_prefix,slug,name_si,name_en,category_id) VALUES ('MIX','conc-$i','x','c$i',(SELECT id FROM categories WHERE slug='mixed-flowers'))" >/dev/null &
done
wait
RES="$($PSQL -d rbn -At -c "SELECT count(*) || ',' || count(DISTINCT code) || ',' || (max(substr(code,9)::int) - min(substr(code,9)::int) + 1) FROM products WHERE slug LIKE 'conc-%'")"
[ "$RES" = "40,40,40" ] && echo "CONCURRENCY TEST PASSED (40 unique, gap-free codes)" || { echo "CONCURRENCY FAILED: $RES"; exit 1; }

