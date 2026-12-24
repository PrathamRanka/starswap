#!/usr/bin/env bash
set -Eeuo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_S3_URI="${BACKUP_S3_URI:-}"

command -v docker >/dev/null 2>&1 || { echo "docker is required" >&2; exit 1; }
docker compose -f "$COMPOSE_FILE" config --quiet

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
archive="$BACKUP_DIR/starswap-postgres-$timestamp.dump.gz"
tmp_file="$archive.tmp"

cleanup() { rm -f "$tmp_file"; }
trap cleanup EXIT

echo "Creating PostgreSQL backup..."
docker compose -f "$COMPOSE_FILE" exec -T database sh -ec \
  'pg_dump --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  | gzip -9 > "$tmp_file"

test -s "$tmp_file" || { echo "Backup output is empty" >&2; exit 1; }
gzip -t "$tmp_file"
mv "$tmp_file" "$archive"
chmod 600 "$archive"
sha256sum "$archive" > "$archive.sha256"

if [[ -n "$BACKUP_S3_URI" ]]; then
  command -v aws >/dev/null 2>&1 || { echo "AWS CLI is required when BACKUP_S3_URI is set" >&2; exit 1; }
  aws s3 cp "$archive" "$BACKUP_S3_URI/" --sse AES256
  aws s3 cp "$archive.sha256" "$BACKUP_S3_URI/" --sse AES256
fi

find "$BACKUP_DIR" -type f -name 'starswap-postgres-*.dump.gz*' -mtime "+$RETENTION_DAYS" -delete
echo "Backup completed: $archive"
