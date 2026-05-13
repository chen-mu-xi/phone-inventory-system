#!/bin/bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

echo "🔍 Running validate..."
pnpm validate
echo "✅ Validate passed!"
