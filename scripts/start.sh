#!/bin/bash
set -Eeuo pipefail

PORT=5000
DEPLOY_RUN_PORT="${DEPLOY_RUN_PORT:-$PORT}"

cd "$(dirname "$0")/.."

echo "Starting express production server on port ${DEPLOY_RUN_PORT}..."
PORT=$DEPLOY_RUN_PORT node dist-server/server.js
