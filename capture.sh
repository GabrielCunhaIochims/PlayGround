#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL to capture.}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to an evidence directory outside the project.}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"

case "$CAPTURE_URL" in
  http://*|https://*) ;;
  *) echo "CAPTURE_URL must be an absolute http(s) URL." >&2; exit 1 ;;
esac
[[ "$CAPTURE_DIR" == /* ]] || { echo "CAPTURE_DIR must be an absolute path outside the project." >&2; exit 1; }
/usr/bin/time -p node -e 'const u=new URL(process.argv[1]); if (!u.hostname) process.exit(1)' "$CAPTURE_URL"
case "$(cd "$(dirname "$CAPTURE_DIR")" 2>/dev/null && pwd)/$(basename "$CAPTURE_DIR")/" in
  "$PROJECT_DIR"/|"$PROJECT_DIR"/*) echo "CAPTURE_DIR must be outside the project source tree." >&2; exit 1 ;;
esac
/usr/bin/time -p test -f "$RUNTIME_DIR/scripts/default-capture.mjs"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"

# The runtime capture opens the exact URL, waits for load/fonts/visible content,
# captures desktop and mobile, and closes the Chromium instance in a finally block.
CAPTURE_STRICT=1 /usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
/usr/bin/time -p test -s "$CAPTURE_DIR/final-desktop.png"
/usr/bin/time -p test -s "$CAPTURE_DIR/final-mobile.png"
