#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT_DIR"

chmod +x dev
./dev --stop

echo
read -n 1 -s -r -p "Mit beliebiger Taste schliessen ..."
echo
