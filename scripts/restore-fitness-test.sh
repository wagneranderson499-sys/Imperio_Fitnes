#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RESTORE_DATABASE:?Choose a NEW database whose name starts with fitness_restore_}"
: "${BACKUP_PATH:?Set backup directory}"
: "${RESTORE_MEDIA_DIR:?Choose a NEW empty uploads directory}"
case "$RESTORE_DATABASE" in fitness_restore_*) ;; *) echo "Refusing non-test target" >&2; exit 1;; esac
test -f "$BACKUP_PATH/database.dump"
test ! -e "$RESTORE_MEDIA_DIR"
if command -v sha256sum >/dev/null; then
  (cd "$BACKUP_PATH" && sha256sum --check SHA256SUMS)
else
  (cd "$BACKUP_PATH" && shasum -a 256 --check SHA256SUMS)
fi
# CREATE fails if a database with this name already exists. No --clean or DROP.
createdb "$RESTORE_DATABASE"
mkdir -m 700 "$RESTORE_MEDIA_DIR"
pg_restore --exit-on-error --no-owner --no-acl --dbname="$RESTORE_DATABASE" "$BACKUP_PATH/database.dump"
tar -xzf "$BACKUP_PATH/uploads.tar.gz" -C "$RESTORE_MEDIA_DIR"
psql --dbname="$RESTORE_DATABASE" --set=ON_ERROR_STOP=1 --command="SELECT count(*) AS migrations FROM fitness.flyway_schema_history WHERE success;"
echo "Restored isolated test database. Run API read-only checks before approving the backup."
