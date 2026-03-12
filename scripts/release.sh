#!/usr/bin/env bash
set -euo pipefail

# ─── Configuration ───────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
VERSION=$(node -p "require('$PROJECT_DIR/package.json').version")
ZIP_NAME="one-click-login-v${VERSION}.zip"
DIST_DIR="$PROJECT_DIR/dist"
RELEASE_DIR="$PROJECT_DIR/release"

echo "🚀 Building One-Click Login v${VERSION}..."

# ─── Build ───────────────────────────────────────────────────────
cd "$PROJECT_DIR"
pnpm build

if [ ! -d "$DIST_DIR" ]; then
  echo "❌ Build failed: dist/ directory not found"
  exit 1
fi

# ─── Package ─────────────────────────────────────────────────────
mkdir -p "$RELEASE_DIR"
cd "$DIST_DIR"
zip -r "$RELEASE_DIR/$ZIP_NAME" . -x '*.map' '*.DS_Store'

echo ""
echo "✅ Release package created:"
echo "   📦 $RELEASE_DIR/$ZIP_NAME"
echo ""
echo "To install: unzip and load as unpacked extension in chrome://extensions/"
