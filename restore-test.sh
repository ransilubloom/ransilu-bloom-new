#!/usr/bin/env bash
# Restore test: loads a backup into a SEPARATE, EMPTY scratch database and compares row counts with the live one.
#   DATABASE_URL=<live>  RESTORE_DATABASE_URL=<empty scratch database, NOT the live one>  ./scripts/restore-test.sh backups/rbn-....dump
# Refuses to run if both URLs are the same or the target is not empty. Prints PASS/FAIL per table.
set -euo pipefail
file="${1:?usage: restore-test.sh <backup.dump>}"
: "${DATABASE_URL:?Set DATABASE_URL (live, read only use)}" "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL (empty scratch database)}"
[ "$DATABASE_URL" != "$RESTORE_DATABASE_URL" ] || { echo "REFUSED: RESTORE_DATABASE_URL must not be the live database"; exit 1; }
for c in pg_restore psql; do command -v $c >/dev/null || { echo "$c not found: install the PostgreSQL client tools"; exit 1; }; done
n=$(psql "$RESTORE_DATABASE_URL" -Atc "select count(*) from information_schema.tables where table_schema='public'")
[ "$n" = "0" ] || { echo "REFUSED: the scratch database is not empty ($n tables)"; exit 1; }
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$RESTORE_DATABASE_URL" "$file"
fail=0
for t in products product_images image_assets categories occasions flower_types colors wrap_options site_settings home_content builder_settings admin_users admin_recovery_codes audit_logs schema_migrations; do
  a=$(psql "$DATABASE_URL" -Atc "select count(*) from $t" 2>/dev/null || echo "missing")
  b=$(psql "$RESTORE_DATABASE_URL" -Atc "select count(*) from $t" 2>/dev/null || echo "missing")
  if [ "$a" = "$b" ]; then echo "PASS $t: $a"; else echo "FAIL $t: live=$a restored=$b (rows added after the backup are expected to differ; re-run right after a fresh backup)"; fail=1; fi
done
bytes_live=$(psql "$DATABASE_URL" -Atc "select coalesce(sum(byte_size),0) from image_assets"); bytes_rest=$(psql "$RESTORE_DATABASE_URL" -Atc "select coalesce(sum(octet_length(data)),0) from image_assets")
[ "$bytes_live" = "$bytes_rest" ] && echo "PASS picture bytes: $bytes_rest" || { echo "FAIL picture bytes: live=$bytes_live restored=$bytes_rest"; fail=1; }
[ $fail = 0 ] && echo "RESTORE TEST: PASS" || { echo "RESTORE TEST: FAIL"; exit 1; }
