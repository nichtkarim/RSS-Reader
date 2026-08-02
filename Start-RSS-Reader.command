#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

chmod +x dev
./dev --detach --force

echo
echo "RSS Reader wurde im Hintergrund gestartet."
echo "Frontend: http://localhost:3000"
echo "Backend:  http://localhost:8000/api/v1/health"

open "http://localhost:3000" >/dev/null 2>&1 || true

echo
read -n 1 -s -r -p "Mit beliebiger Taste schliessen ..."
echo
