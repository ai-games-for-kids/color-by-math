#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
PORT="${PORT:-8086}"
echo "Starting Color by Math at http://localhost:${PORT}"
exec python3 -m http.server "${PORT}"
