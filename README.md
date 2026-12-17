# Fresher Welcome Voting

Go (API) + React/Vite (client), Postgres. Mobile-first. Runs on Docker via Colima.

## Phone / LAN access

```sh
make lan        # builds + starts dev stack, prints http://<your-lan-ip>:5173
make seed-demo  # demo students + performances + admin (admin / supersecret1)
```

Open the printed `http://192.168.x.x:5173` on a phone on the same Wi-Fi.
On macOS, allow incoming connections for Docker if prompted.
(The client container's nginx proxies `/api` same-origin, so no CORS issues.
The Go API also runs with `CORS_ORIGINS=*` in dev for direct calls.)

**Camera / QR scanning on a phone:** browsers only expose the camera on `https://`
or `localhost`. The dev stack includes a Caddy HTTPS endpoint on `:8443` using a
local CA, so QR scanning works on phones once you trust the CA:

```sh
make lan   # prints both URLs
make ca    # exports infra/rootCA.crt and prints trust steps
```

- iPhone: share `infra/rootCA.crt` → install profile → Settings > General > About >
  Certificate Trust Settings → enable **Voting Local CA**.
- Android: Settings > Security > Install a certificate > CA certificate → pick the file.
- Then open `https://<lan-ip>:8443` and allow the camera prompt.

`http://<lan-ip>:5173` still works for **Enter ID** with no trust step.

## Student login
- **Scan QR** — scans the `id;name;nrc` QR on the student card (name ignored). Needs HTTPS.
- **Enter ID** — type just the **Student ID** and **NRC** (no name needed). Works on HTTP.

## Common commands

```sh
make help          # list targets
make up / down     # start / stop dev stack
make logs          # tail logs
make seed          # interactive admin seeding (hidden password)
make seed-demo     # one-command demo data
make client-dev    # Vite only (also listens on LAN, proxy -> localhost:8080)
make prod          # prod stack (requires infra/.env)
```

## Dev without Docker

```sh
make client-dev    # http://<lan-ip>:5173
make run           # Go API on :8080 (needs DATABASE_URL)
```

## Layout

```
service/   Go API — cmd/api, cmd/seedadmin, internal/{config,db,store,flusher,httpapi}
client/    React + TS + Tailwind + framer-motion + lucide
infra/     docker-compose.dev.yml, docker-compose.yml, .env.example, nginx/
scripts/   seed-admin.sh, seed-admin-local.sh
```
