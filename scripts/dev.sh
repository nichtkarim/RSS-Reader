#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_PORT="${BACKEND_PORT:-8000}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"
FORCE_KILL_PORTS="false"
DETACH_MODE="false"
STOP_ONLY="false"
RUN_DIR="$ROOT_DIR/.dev"
BACKEND_PID_FILE="$RUN_DIR/backend.pid"
FRONTEND_PID_FILE="$RUN_DIR/frontend.pid"
BACKEND_LOG_FILE="$RUN_DIR/backend.log"
FRONTEND_LOG_FILE="$RUN_DIR/frontend.log"

usage() {
  cat <<'EOF'
Usage: ./scripts/dev.sh [--force] [--detach] [--stop] [--help]

Options:
  --force   Kill processes already using ports 8000/3000.
  --detach  Start backend/frontend in background and return immediately.
  --stop    Stop detached backend/frontend processes.
  --help    Show this help.

Environment variables:
  BACKEND_PORT   Default: 8000
  FRONTEND_PORT  Default: 3000
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force)
      FORCE_KILL_PORTS="true"
      shift
      ;;
    --help|-h)
      usage
      exit 0
      ;;
    --detach)
      DETACH_MODE="true"
      shift
      ;;
    --stop)
      STOP_ONLY="true"
      shift
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if ! command -v lsof >/dev/null 2>&1; then
  echo "lsof is required but not found." >&2
  exit 1
fi

if [[ ! -d "$BACKEND_DIR" || ! -d "$FRONTEND_DIR" ]]; then
  echo "Could not find backend/frontend folders. Run this script from the repository." >&2
  exit 1
fi

ensure_env_files() {
  if [[ ! -f "$BACKEND_DIR/.env" && -f "$BACKEND_DIR/.env.example" ]]; then
    cp "$BACKEND_DIR/.env.example" "$BACKEND_DIR/.env"
    echo "Created backend/.env from .env.example"
  fi

  if [[ ! -f "$FRONTEND_DIR/.env.local" && -f "$FRONTEND_DIR/.env.example" ]]; then
    cp "$FRONTEND_DIR/.env.example" "$FRONTEND_DIR/.env.local"
    echo "Created frontend/.env.local from .env.example"
  fi
}

ensure_run_dir() {
  mkdir -p "$RUN_DIR"
}

stop_detached() {
  local stopped="false"
  for file in "$BACKEND_PID_FILE" "$FRONTEND_PID_FILE"; do
    if [[ -f "$file" ]]; then
      local pid
      pid="$(cat "$file" 2>/dev/null || true)"
      if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
        echo "Stopping process $pid"
        kill "$pid" || true
        stopped="true"
      fi
      rm -f "$file"
    fi
  done
  if [[ "$stopped" == "false" ]]; then
    echo "No detached dev processes found."
  fi
}

port_pids() {
  local port="$1"
  lsof -tiTCP:"$port" -sTCP:LISTEN || true
}

check_or_cleanup_port() {
  local port="$1"
  local pids
  pids="$(port_pids "$port")"

  if [[ -z "$pids" ]]; then
    return 0
  fi

  if [[ "$FORCE_KILL_PORTS" == "true" ]]; then
    echo "Port $port is in use. Killing: $pids"
    kill $pids || true
    sleep 1
    return 0
  fi

  echo "Port $port is already in use by: $pids" >&2
  echo "Use --force to stop those processes automatically." >&2
  exit 1
}

ensure_backend_runtime() {
  if [[ ! -d "$BACKEND_DIR/.venv" ]]; then
    echo "Creating backend virtual environment..."
    (cd "$BACKEND_DIR" && python3.12 -m venv .venv)
  fi

  if [[ ! -x "$BACKEND_DIR/.venv/bin/uvicorn" ]]; then
    echo "Installing backend dependencies..."
    (cd "$BACKEND_DIR" && .venv/bin/pip install -r requirements.txt)
  fi
}

ensure_frontend_runtime() {
  if [[ ! -d "$FRONTEND_DIR/node_modules" ]]; then
    echo "Installing frontend dependencies..."
    (cd "$FRONTEND_DIR" && npm install)
  fi
}

wait_for_http() {
  local name="$1"
  local url="$2"
  local attempts=30

  for ((i=1; i<=attempts; i++)); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      echo "$name is ready: $url"
      return 0
    fi
    sleep 1
  done

  echo "$name did not become ready in time: $url" >&2
  return 1
}

cleanup() {
  if [[ "$DETACH_MODE" == "true" ]]; then
    return
  fi
  echo
  echo "Stopping development servers..."
  if [[ -n "${BACKEND_PID:-}" ]] && kill -0 "$BACKEND_PID" >/dev/null 2>&1; then
    kill "$BACKEND_PID" || true
  fi
  if [[ -n "${FRONTEND_PID:-}" ]] && kill -0 "$FRONTEND_PID" >/dev/null 2>&1; then
    kill "$FRONTEND_PID" || true
  fi
}

trap cleanup EXIT INT TERM

if [[ "$STOP_ONLY" == "true" ]]; then
  stop_detached
  exit 0
fi

ensure_env_files
check_or_cleanup_port "$BACKEND_PORT"
check_or_cleanup_port "$FRONTEND_PORT"
ensure_backend_runtime
ensure_frontend_runtime

if [[ "$DETACH_MODE" == "true" ]]; then
  ensure_run_dir
  echo "Starting backend on port $BACKEND_PORT (detached)..."
  (
    cd "$BACKEND_DIR"
    nohup .venv/bin/uvicorn app.main:app --host localhost --port "$BACKEND_PORT" >>"$BACKEND_LOG_FILE" 2>&1 &
    echo $! >"$BACKEND_PID_FILE"
  )
  echo "Starting frontend on port $FRONTEND_PORT (detached)..."
  (
    cd "$FRONTEND_DIR"
    nohup npm run dev -- --hostname localhost --port "$FRONTEND_PORT" >>"$FRONTEND_LOG_FILE" 2>&1 &
    echo $! >"$FRONTEND_PID_FILE"
  )

  wait_for_http "Backend" "http://localhost:${BACKEND_PORT}/api/v1/health"
  wait_for_http "Frontend" "http://localhost:${FRONTEND_PORT}"
  echo
  echo "Development environment is running in background:"
  echo "- Frontend: http://localhost:${FRONTEND_PORT}"
  echo "- Backend health: http://localhost:${BACKEND_PORT}/api/v1/health"
  echo "- Logs: $BACKEND_LOG_FILE, $FRONTEND_LOG_FILE"
  echo "- Stop: ./dev --stop"
  exit 0
fi

echo "Starting backend on port $BACKEND_PORT..."
(
  cd "$BACKEND_DIR"
  exec .venv/bin/uvicorn app.main:app --host localhost --port "$BACKEND_PORT"
) &
BACKEND_PID=$!

echo "Starting frontend on port $FRONTEND_PORT..."
(
  cd "$FRONTEND_DIR"
  exec npm run dev -- --hostname localhost --port "$FRONTEND_PORT"
) &
FRONTEND_PID=$!

wait_for_http "Backend" "http://localhost:${BACKEND_PORT}/api/v1/health"
wait_for_http "Frontend" "http://localhost:${FRONTEND_PORT}"

echo
echo "Development environment is running:"
echo "- Frontend: http://localhost:${FRONTEND_PORT}"
echo "- Backend health: http://localhost:${BACKEND_PORT}/api/v1/health"
echo
echo "Press Ctrl+C to stop both servers."

wait
