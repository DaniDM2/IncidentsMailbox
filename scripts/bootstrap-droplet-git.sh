#!/usr/bin/env bash
# Run ONCE on the Droplet after adding the GitHub deploy key (read-only).
# Preserves /opt/mailbox/.env and replaces the zip upload with a git clone.
set -euo pipefail

REPO_SSH="${REPO_SSH:-git@github.com:DaniDM2/IncidentsMailbox.git}"
APP_DIR="${APP_DIR:-/opt/mailbox}"
BRANCH="${DEPLOY_BRANCH:-main}"

if [ ! -f /root/.ssh/mailbox_github_ro ]; then
  echo "Missing /root/.ssh/mailbox_github_ro — generate the deploy key first."
  exit 1
fi

echo "Testing GitHub auth..."
ssh -T git@github.com 2>&1 | head -5 || true

TMP_ENV="$(mktemp)"
if [ -f "$APP_DIR/.env" ]; then
  cp "$APP_DIR/.env" "$TMP_ENV"
  echo "Saved existing .env"
else
  rm -f "$TMP_ENV"
fi

STAMP="$(date +%Y%m%d%H%M%S)"
if [ -d "$APP_DIR" ]; then
  mv "$APP_DIR" "${APP_DIR}.bak.${STAMP}"
  echo "Moved old tree to ${APP_DIR}.bak.${STAMP}"
fi

git clone --branch "$BRANCH" --single-branch "$REPO_SSH" "$APP_DIR"
cd "$APP_DIR"

if [ -f "$TMP_ENV" ]; then
  mv "$TMP_ENV" "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo "Restored .env"
fi

chmod +x scripts/deploy-droplet.sh scripts/bootstrap-droplet-git.sh 2>/dev/null || true

docker compose up -d --build
sleep 8
curl -fsS http://127.0.0.1/api/health
echo
echo "Bootstrap OK — /opt/mailbox is now a git checkout of $BRANCH."
