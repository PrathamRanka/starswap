#!/usr/bin/env bash
set -Eeuo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 path/to/starswap-postgres.dump.gz" >&2
  exit 2
fi

archive="$1"
[[ -f "$archive" ]] || { echo "Backup file not found: $archive" >&2; exit 1; }
gzip -t "$archive"
echo "WARNING: this replaces objects in the configured StarSwap database."
read -r -p "Type RESTORE to continue: " confirmation
[[ "$confirmation" == "RESTORE" ]] || { echo "Restore cancelled."; exit 1; }

gzip -dc "$archive" | docker compose exec -T database sh -ec \
  'pg_restore --clean --if-exists --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose restart backend
curl --fail --retry 10 --retry-delay 3 http://localhost/health/ready
echo "Restore completed. Verify sign-in, repository feed, and leaderboard flows."
