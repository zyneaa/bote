# Reverse-proxy notes
#
# In the provided compose files, the `client` (nginx) container already fronts
# the Go API at `/api/` and serves the built SPA. No separate proxy is required.
#
# For a TLS-terminating reverse proxy (e.g. Caddy / Traefik / nginx + certbot),
# point it at the `client` container's :80 and proxy all paths. Example Caddyfile:
#
#   vote.example.com {
#       reverse_proxy localhost:80
#   }
#
# An optional nginx TLS variant lives in infra/nginx/voting.conf.
