#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/mailbox}"
BRANCH="${DEPLOY_BRANCH:-main}"

cd "$APP_DIR"

if [ ! -d .git ]; then
  echo "ERROR: $APP_DIR is not a git checkout. Finish deploy-key setup first."
  exit 1
fi

if [ ! -f .env ]; then
  echo "ERROR: missing $APP_DIR/.env"
  exit 1
fi

if [ "${DEPLOY_SKIP_GIT:-}" != "1" ]; then
  echo "Fetching $BRANCH..."
  git fetch origin "$BRANCH"
  git checkout "$BRANCH"
  git reset --hard "origin/$BRANCH"
else
  echo "Skipping git fetch (already updated by caller)"
fi

echo "Rebuilding stack..."
docker compose up -d --build

echo "Health check (wait for migrate/seed)..."
ok=0
for i in $(seq 1 45); do
  if curl -fsS http://127.0.0.1/api/health; then
    echo
    ok=1
    break
  fi
  echo "  attempt $i/45 — backend not ready yet"
  sleep 2
done

if [ "$ok" -ne 1 ]; then
  echo "Health check timed out after ~90s"
  docker compose ps
  docker compose logs backend --tail 40 || true
  exit 1
fi

echo "Deploy OK."
