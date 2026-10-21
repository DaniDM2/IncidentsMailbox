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

echo "Fetching $BRANCH..."
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git reset --hard "origin/$BRANCH"

echo "Rebuilding stack..."
docker compose up -d --build

echo "Health check..."
sleep 5
curl -fsS http://127.0.0.1/api/health
echo
echo "Deploy OK."
