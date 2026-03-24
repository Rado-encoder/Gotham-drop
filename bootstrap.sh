#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="$SCRIPT_DIR/.env"
ENV_EXAMPLE_FILE="$SCRIPT_DIR/.env.example"

DOCKER_COMPOSE_CMD=()

log() {
  printf '[GOTHAM DROP] %s\n' "$1"
}

fail() {
  printf '[GOTHAM DROP] ERROR: %s\n' "$1" >&2
  exit 1
}

command_exists() {
  command -v "$1" >/dev/null 2>&1
}

detect_compose_command() {
  if docker compose version >/dev/null 2>&1; then
    DOCKER_COMPOSE_CMD=(docker compose)
    return
  fi

  if command_exists docker-compose; then
    DOCKER_COMPOSE_CMD=(docker-compose)
    return
  fi

  fail "Docker Compose is not available. Install Docker Desktop or docker-compose and try again."
}

run_compose() {
  "${DOCKER_COMPOSE_CMD[@]}" "$@"
}

load_env() {
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
}

ensure_env_file() {
  if [[ -f "$ENV_FILE" ]]; then
    log "Using existing .env file."
    return
  fi

  if [[ ! -f "$ENV_EXAMPLE_FILE" ]]; then
    fail ".env.example was not found."
  fi

  cp "$ENV_EXAMPLE_FILE" "$ENV_FILE"
  log "Created .env from .env.example."
}

require_docker() {
  if ! command_exists docker; then
    fail "Docker is not installed or not on PATH."
  fi

  if ! command_exists curl; then
    fail "curl is required for readiness checks. Install curl and try again."
  fi

  if ! docker info >/dev/null 2>&1; then
    fail "Docker is installed but the daemon is not running. Start Docker and try again."
  fi

  detect_compose_command
}

wait_for_http() {
  local url="$1"
  local label="$2"
  local timeout_seconds="${3:-180}"
  local attempt=1

  while (( attempt <= timeout_seconds )); do
    if curl --silent --show-error --fail "$url" >/dev/null 2>&1; then
      log "$label is ready."
      return
    fi

    sleep 1
    ((attempt++))
  done

  fail "Timed out waiting for $label at $url."
}

wait_for_ollama_service() {
  local timeout_seconds="${1:-180}"
  local attempt=1

  while (( attempt <= timeout_seconds )); do
    if run_compose exec -T ollama ollama list >/dev/null 2>&1; then
      log "Ollama runtime is ready."
      return
    fi

    sleep 1
    ((attempt++))
  done

  fail "Timed out waiting for the Ollama container to accept commands."
}

ensure_model_pulled() {
  local model_name="$1"

  log "Pulling Ollama model $model_name if needed. This may take a while on first run."
  run_compose exec -T ollama ollama pull "$model_name"
}

import_excel_seed() {
  log "Importing the Excel workbook into MongoDB."
  run_compose run --rm --no-deps backend npm run import:excel
}

print_summary() {
  local frontend_port="$1"
  local backend_port="$2"

  cat <<EOF

GOTHAM DROP is ready.

Frontend: http://localhost:${frontend_port}
Admin:    http://localhost:${frontend_port}/admin
Backend:  http://localhost:${backend_port}/api/health

Suggested demo user: u-analyst-1
Suggested admin user: u-admin-1
EOF
}

main() {
  cd "$SCRIPT_DIR"

  require_docker
  ensure_env_file
  load_env

  local frontend_port="${FRONTEND_PORT:-5173}"
  local backend_port="${BACKEND_PORT:-4000}"
  local ollama_model="${OLLAMA_MODEL:-llama3.2:3b}"
  local backend_health_url="http://localhost:${backend_port}/api/health"
  local frontend_url="http://localhost:${frontend_port}"

  log "Building images and starting the Docker Compose stack."
  run_compose up -d --build

  wait_for_ollama_service
  ensure_model_pulled "$ollama_model"

  log "Waiting for the backend health endpoint."
  wait_for_http "$backend_health_url" "Backend health endpoint" 180

  import_excel_seed

  log "Waiting for the frontend to become reachable."
  wait_for_http "$frontend_url" "Frontend" 180

  print_summary "$frontend_port" "$backend_port"
}

main "$@"
