# Fresher Welcome Voting

Go (API) + React/Vite (client), Postgres. Mobile-first. Runs on Docker via Colima.

## Dev + network access

```sh
make lan        # builds + starts dev stack, prints http://<your-ip>:5173
make seed-demo  # demo students + performances + admin (admin / supersecret1)
```

Open the printed `http://192.168.x.x:5173` on any device on the same network
(phone, laptop). On macOS, allow incoming connections for Docker if prompted.
The client container's nginx proxies `/api` same-origin, so there are no CORS
issues. The Go API also runs with `CORS_ORIGINS=*` in dev for direct calls.

Plain HTTP is fine for **Enter ID**. Camera / QR scanning needs a secure context
(`https://` or `localhost`) — over a plain-HTTP LAN IP the browser will not
expose the camera, so use **Enter ID** there.

## Student login
- **Enter ID** — type just the **Student ID** and the **NRC number** (no name needed).
- **Scan QR** — scans the `id;name;nrc` QR on the student card (name ignored). Only the numeric part of the NRC is used. Needs a secure context (`http://localhost` or HTTPS).

## Deploy on a VPS (Docker + Caddy TLS)

Prereqs on the VPS: Docker + Compose plugin, and a domain whose **A/AAAA record
points at the VPS**. Ports 80 and 443 must be open.

```sh
git clone <repo> && cd <repo>/infra
cp .env.example .env      # fill in POSTGRES_PASSWORD, VOTER_PEPPER, SESSION_SECRET, SITE_ADDRESS
make prod                 # docker compose -f infra/docker-compose.yml up -d --build
```

`make prod` builds the Go API and the SPA, then starts:

```
caddy (public :80/:443, auto TLS)  ->  client (nginx, internal :80)  ->  service (Go, internal :8080)  ->  db
```

- **Caddy** obtains and renews Let's Encrypt certs for `SITE_ADDRESS` and stores
  them in the `caddy_data` volume. No manual cert config.
- Only Caddy is exposed; the client and API have no published ports.
- `VOTER_PEPPER` and `SESSION_SECRET` must be 32+ random chars (enforced in prod).
  Keep `VOTER_PEPPER` stable across restarts.
- Set `SITE_ADDRESS` to your domain (e.g. `vote.example.com`) and
  `CORS_ORIGINS=https://<that domain>`.

Seed the first admin after the stack is up:

```sh
make seed        # interactive admin seeder (runs in the service container)
```

## Common commands

```sh
make help          # list targets
make up / down     # start / stop dev stack
make lan           # start dev stack + print network URL
make logs          # tail logs
make seed          # interactive admin seeding (hidden password)
make seed-demo     # one-command demo data
make client-dev    # Vite only (network-accessible, proxy -> localhost:8080)
make prod          # prod stack (requires infra/.env)
```

## Dev without Docker

```sh
make client-dev    # http://localhost:5173 (also reachable via your machine IP)
make run           # Go API on :8080 (needs DATABASE_URL)
```

## Layout

```
service/   Go API — cmd/api, cmd/seedadmin, internal/{config,db,store,flusher,httpapi}
client/    React + TS + Tailwind + framer-motion + lucide
infra/     docker-compose.dev.yml, docker-compose.yml, .env.example, nginx/
scripts/   seed-admin.sh, seed-admin-local.sh
```
