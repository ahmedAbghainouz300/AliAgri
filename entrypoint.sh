#!/bin/bash
# AliAgri all-in-one entrypoint: PostgreSQL + Spring Boot + Nginx in one container.
set -euo pipefail

PGDATA=/var/lib/postgresql/data
BACKUP_DIR=/backups
PG_USER=aliagri
PG_DB=aliagri
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"

log() { echo ">> $*"; }

mkdir -p /run/postgresql "$PGDATA" "$BACKUP_DIR"
chown postgres:postgres /run/postgresql "$PGDATA"
chmod 700 "$PGDATA"

# Reads a secret from the data volume, creating it once if it does not exist yet.
persist_secret() {
  local file="$1" bytes="$2"
  if [ ! -s "$file" ]; then
    head -c "$bytes" /dev/urandom | base64 | tr -d '/+=\n' > "$file"
    chmod 600 "$file"
  fi
  cat "$file"
}

# 1) Cluster init (only when the volume is empty)
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  log "Initializing PostgreSQL cluster"
  su-exec postgres initdb -D "$PGDATA" -E UTF8 --auth-local=trust --auth-host=scram-sha-256
fi

# 2) Secrets: use the ones given in the environment, else generate once and keep them in the volume
DB_PASSWORD="${DB_PASSWORD:-}"
[ -n "$DB_PASSWORD" ] || DB_PASSWORD="$(persist_secret "$PGDATA/.aliagri_db_password" 24)"
export SPRING_DATASOURCE_PASSWORD="$DB_PASSWORD"

JWT_SECRET="${JWT_SECRET:-}"
[ -n "$JWT_SECRET" ] || JWT_SECRET="$(persist_secret "$PGDATA/.aliagri_jwt_secret" 48)"
export JWT_SECRET

# 3) Create role + database once (marker file, so a half-finished first run is retried)
FIRST_RUN=0
if [ ! -f "$PGDATA/.aliagri_ready" ]; then
  FIRST_RUN=1
  log "Creating role and database"
  su-exec postgres pg_ctl -D "$PGDATA" -w -o "-c listen_addresses=''" start
  su-exec postgres psql -v ON_ERROR_STOP=1 -v pw="$DB_PASSWORD" -d postgres <<'SQL'
CREATE ROLE aliagri LOGIN PASSWORD :'pw';
CREATE DATABASE aliagri OWNER aliagri;
SQL
  su-exec postgres pg_ctl -D "$PGDATA" -w stop
  touch "$PGDATA/.aliagri_ready"
fi

# 4) Start PostgreSQL (localhost only: never reachable from outside the container)
log "Starting PostgreSQL"
su-exec postgres postgres -D "$PGDATA" -c listen_addresses=127.0.0.1 &
PG_PID=$!
until su-exec postgres pg_isready -h 127.0.0.1 -q; do
  kill -0 "$PG_PID" 2>/dev/null || { echo "!! PostgreSQL crashed during startup"; exit 1; }
  sleep 1
done

# Keep the DB role password in sync if DB_PASSWORD was changed in .env
echo "ALTER ROLE $PG_USER PASSWORD :'pw';" \
  | su-exec postgres psql -q -v ON_ERROR_STOP=1 -v pw="$DB_PASSWORD" -d postgres

# 5) Backups ---------------------------------------------------------
backup_once() {
  local tag="$1"
  local file="$BACKUP_DIR/aliagri-${tag}$(date +%Y%m%d-%H%M%S).sql.gz"
  if su-exec postgres pg_dump -h /run/postgresql -U "$PG_USER" -d "$PG_DB" --clean --if-exists \
      | gzip > "$file.part"; then
    mv "$file.part" "$file"
    log "Backup written: $file"
  else
    rm -f "$file.part"
    echo "!! Backup failed" >&2
    return 1
  fi
  find "$BACKUP_DIR" -name 'aliagri-*.sql.gz' -mtime +"$BACKUP_KEEP_DAYS" -delete || true
}

# Safety net before every start after an image update: schema migrations run on a saved database.
if [ "$FIRST_RUN" -eq 0 ]; then
  backup_once "prestart-" || echo "!! Pre-start backup failed, continuing"
fi

# Then one backup per day (checked hourly; first check after 10 min, once the app is up).
backup_loop() {
  set +e +o pipefail
  sleep 600
  while true; do
    recent="$(find "$BACKUP_DIR" -name 'aliagri-*.sql.gz' -mmin -1380 2>/dev/null | head -n 1)"
    [ -n "$recent" ] || { set -o pipefail; backup_once ""; set +o pipefail; }
    sleep 3600
  done
}
backup_loop &
BACKUP_PID=$!

# 6) Application ------------------------------------------------------
log "Starting Spring Boot"
java -XX:MaxRAMPercentage=60 -jar /app/app.jar &
JAVA_PID=$!

log "Starting Nginx"
nginx -g 'daemon off;' &
NGINX_PID=$!

shutdown() {
  trap - EXIT
  kill "$NGINX_PID" "$BACKUP_PID" "$JAVA_PID" 2>/dev/null || true
  wait "$JAVA_PID" 2>/dev/null || true          # let Spring close its DB connections first
  kill -INT "$PG_PID" 2>/dev/null || true       # SIGINT = fast shutdown
  wait "$PG_PID" 2>/dev/null || true
}
trap shutdown EXIT
trap 'exit 0' TERM INT

# If the database, Spring or Nginx dies, stop the container so "restart: unless-stopped" brings it back clean
wait -n "$PG_PID" "$JAVA_PID" "$NGINX_PID" || true
echo "!! A process exited, stopping container"
exit 1
