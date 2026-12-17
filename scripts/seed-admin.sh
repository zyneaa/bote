#!/usr/bin/env bash
# Interactive admin seeder — runs inside a throwaway container on the dev DB network,
# or locally if `go` + DATABASE_URL are available.
#
#   ./scripts/seed-admin.sh          # dev compose stack (default)
#   ./scripts/seed-admin.sh prod     # prod compose stack
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV="${1:-dev}"

if [[ "$ENV" == "dev" ]]; then
  COMPOSE="$ROOT/infra/docker-compose.dev.yml"
else
  COMPOSE="$ROOT/infra/docker-compose.yml"
fi

# Run the seeder inside the `service` image so it shares the DB network and env.
# --no-deps: don't restart the API; just exec a one-off container.
exec docker compose -f "$COMPOSE" run --rm --no-deps -T \
  --entrypoint /seedadmin service
