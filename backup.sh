#!/usr/bin/env bash
# Full database backup (schema + data, including pictures and the owner account) with pg_dump.
#   DATABASE_URL='postgres://...?sslmode=require' ./scripts/backup.sh
# The file contains PRIVATE data (password hash, encrypted MFA secret). Keep it encrypted and OUTSIDE the hosting providers
# (Blueprint V3 section 18: a copy independent of Neon/Render/Cloudflare). Needs the PostgreSQL client tools (pg_dump), version >= the server's.
set -euo pipefail
: "${DATABASE_URL:?Set DATABASE_URL}"
command -v pg_dump >/dev/null || { echo "pg_dump not found: install the PostgreSQL client tools"; exit 1; }
mkdir -p backups
out="backups/rbn-$(date -u +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-privileges --file="$out" "$DATABASE_URL"
chmod 600 "$out"
echo "backup written: $out ($(wc -c < "$out") bytes)"
echo "Next: copy it to a place that is not Neon/Render/Cloudflare, and run scripts/restore-test.sh occasionally."
