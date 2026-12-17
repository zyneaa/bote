#!/usr/bin/env bash
# Convenience wrapper around the Go module for local (non-container) seeding.
#   DATABASE_URL=postgres://... ./scripts/seed-admin-local.sh
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
exec env "DATABASE_URL=${DATABASE_URL:-postgres://voting:voting@localhost:5432/voting?sslmode=disable}" \
  go run "$ROOT/service/cmd/seedadmin"
