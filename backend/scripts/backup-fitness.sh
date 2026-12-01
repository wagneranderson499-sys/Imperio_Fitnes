#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGDATABASE:?Set PGDATABASE to the confirmed database}"
: "${PGUSER:?Set PGUSER to a read-only backup role}"
: "${BACKUP_DIR:?Set an external backup directory}"
: "${MEDIA_DIR:?Set the persistent uploads directory}"
command -v pg_dump >/dev/null
test -d "$MEDIA_DIR"
mkdir -p "$BACKUP_DIR"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
destination="$BACKUP_DIR/fitness-$stamp"
mkdir "$destination"
# Use .pgpass (0600) or a PostgreSQL service file; never pass passwords on argv.
pg_dump --format=custom --no-owner --no-acl --file="$destination/database.dump"
tar -czf "$destination/uploads.tar.gz" -C "$MEDIA_DIR" .
if command -v sha256sum >/dev/null; then
  (cd "$destination" && sha256sum database.dump uploads.tar.gz > SHA256SUMS)
else
  (cd "$destination" && shasum -a 256 database.dump uploads.tar.gz > SHA256SUMS)
fi
echo "Backup created: $destination"
