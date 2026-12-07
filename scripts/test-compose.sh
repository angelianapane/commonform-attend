#!/usr/bin/env bash
# Isolated synthetic release verification. Uses two uniquely named Compose projects.
set -euo pipefail
scratch=$(mktemp -d)
source_project="attend-qa-$(openssl rand -hex 5)"
restored_project="${source_project}-restored"
export POSTGRES_PASSWORD WEB_PASSWORD REGISTRATION_KEY APP_ORIGIN
POSTGRES_PASSWORD=$(openssl rand -hex 32)
WEB_PASSWORD=$(openssl rand -hex 32)
REGISTRATION_KEY=$(openssl rand -hex 32)
APP_ORIGIN=http://localhost:3000
password=$(openssl rand -hex 24)
cleanup() {
  local result=$?
  if ((result)); then
    docker compose -p "$source_project" ps -a || true
    docker compose -p "$restored_project" ps -a || true
    docker compose -p "$source_project" logs --tail=80 || true
    docker compose -p "$restored_project" logs --tail=80 || true
  fi
  docker compose -p "$source_project" down --volumes >/dev/null 2>&1 || true
  docker compose -p "$restored_project" down --volumes >/dev/null 2>&1 || true
  rm -rf -- "$scratch"
}
trap cleanup EXIT
wait_for_web() {
  for attempt in {1..60}; do
    curl -fsS "$APP_ORIGIN/" -o /dev/null 2>/dev/null && return
    sleep 1
  done
  return 1
}
post() {
  local op=$1
  shift
  local next
  next=$(curl -fsS -o /dev/null -w '%{redirect_url}' \
    -b "$scratch/cookies" -c "$scratch/cookies" -H "Origin: $APP_ORIGIN" \
    "$@" "$APP_ORIGIN/actions/$op")
  [[ "$next" == "$APP_ORIGIN/"*'ok=1' ]]
}
compose_source() { docker compose -p "$source_project" "$@"; }
compose_restore() { docker compose -p "$restored_project" "$@"; }

docker compose version
compose_source up --build --detach
wait_for_web
post register --data-urlencode 'organisation=Birch Test Studio' \
  --data-urlencode 'name=Synthetic Owner' --data-urlencode 'email=owner@compose.example' \
  --data-urlencode "password=$password" --data-urlencode "key=$REGISTRATION_KEY" \
  --data-urlencode 'locale=en' --data-urlencode 'zone=UTC'
post punch -d 'direction=in&mode=remote'
compose_source exec -T database pg_dump -U postgres -d attend -Fc > "$scratch/attend.dump"
test -s "$scratch/attend.dump"
compose_source stop web

compose_restore up --detach --wait --wait-timeout 60 database
compose_restore exec -T database psql -X -v ON_ERROR_STOP=1 -U postgres -d attend \
  -c 'CREATE ROLE attend_runtime NOLOGIN NOBYPASSRLS'
compose_restore exec -T database pg_restore -U postgres -d attend --exit-on-error --single-transaction \
  < "$scratch/attend.dump"
# A restored session should not reinstate an old token. Revoke restored sessions before opening the app.
compose_restore exec -T database psql -X -v ON_ERROR_STOP=1 -U postgres -d attend \
  -c 'TRUNCATE attend.session' >/dev/null
compose_restore up --build --detach
wait_for_web
code=$(curl -sS -o /dev/null -w '%{http_code}' -b "$scratch/cookies" "$APP_ORIGIN/my-data")
[[ "$code" == 401 ]]
post login --data-urlencode 'email=owner@compose.example' --data-urlencode "password=$password"
curl -fsS -b "$scratch/cookies" "$APP_ORIGIN/my-data" | jq -e \
  '.person.name == "Synthetic Owner" and (.attendance | length == 1) and .attendance[0].start_mode == "remote"' >/dev/null
visible=$(compose_restore exec -T database psql -XAt -v ON_ERROR_STOP=1 -U postgres -d attend \
  -c 'SET ROLE attend_runtime' -c 'SELECT count(*) FROM attend.attendance')
[[ "$visible" == *$'\n0' || "$visible" == 0 ]]
echo 'Clean PostgreSQL 18 Compose boot, backup, second-cluster restore, session revocation, login and restored RLS passed.'
