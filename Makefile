.DEFAULT_GOAL := help
COMPOSE_DEV  := docker compose -f infra/docker-compose.dev.yml
COMPOSE_PROD := docker compose -f infra/docker-compose.yml
LAN_IP        = $$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $$1}')

.PHONY: help up lan ca down logs ps prod seed seed-local seed-demo run build test \
        client-dev client-build client-install fmt tidy clean db-shell

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

# ---- Docker stacks ----
up: ## Start dev stack (build + detach)
	@LAN_IP=$(LAN_IP) $(COMPOSE_DEV) up -d --build; \
		echo $(LAN_IP); \

lan: ## Start dev stack and print the LAN URLs for your phone
	@LAN_IP=$(LAN_IP) $(COMPOSE_DEV) up -d --build >/dev/null
	@IP=$(LAN_IP); \
	  echo ""; \
	  echo "  On your phone (same Wi-Fi):"; \
	  echo "    http://$$IP:5173          (manual entry)"; \
	  echo "    https://$$IP:8443         (QR camera — trust the CA first: make ca)"; \
	  echo "  Admin: https://$$IP:8443/admin"; \
	  echo ""

ca: ## Export the local CA cert (share to phone, trust it once → camera works)
	@LAN_IP=$(LAN_IP) $(COMPOSE_DEV) up -d certgen >/dev/null 2>&1
	@$(COMPOSE_DEV) run --rm --no-deps -T --entrypoint sh certgen -c 'cat /certs/rootCA.crt' > ./infra/rootCA.crt 2>/dev/null || \
	  $(COMPOSE_DEV) cp certgen:/certs/rootCA.crt ./infra/rootCA.crt
	@IP=$(LAN_IP); \
	  echo ""; \
	  echo "  CA cert: infra/rootCA.crt"; \
	  echo "  Share it to the phone and trust it:"; \
	  echo "   iPhone:  AirDrop the .crt -> install -> Settings > General > About >"; \
	  echo "            Certificate Trust Settings -> enable 'Voting Local CA'."; \
	  echo "   Android: Settings > Security > Encryption & credentials >"; \
	  echo "            Install a certificate > CA certificate -> pick the file."; \
	  echo ""; \
	  echo "  Then open https://$$IP:8443 and allow the camera prompt."; \
	  echo ""

down: ## Stop dev stack (keep DB volume)
	$(COMPOSE_DEV) down

logs: ## Tail dev stack logs
	$(COMPOSE_DEV) logs -f --tail=100

ps: ## Show dev stack status
	$(COMPOSE_DEV) ps

prod: ## Start prod stack (needs infra/.env)
	$(COMPOSE_PROD) up -d --build

# ---- Seeding ----
seed: ## Interactive admin seeder (in dev container)
	./scripts/seed-admin.sh

seed-local: ## Interactive admin seeder (local go, needs DATABASE_URL)
	./scripts/seed-admin-local.sh

seed-demo: ## Demo students + performances + candidates + admin (admin / supersecret1)
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO students (student_id,name,nrc) VALUES \
	     ('6876','Mg Htet Myet Lynn','9/Pa Ka Kha(N)062526'), \
	     ('7001','Aye Chan','12/Ka Ma Ya(N)010101'), \
	     ('7002','Su Su','1/Ma Ha(N)020202') ON CONFLICT DO NOTHING;"
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO performances (name, sort_order) VALUES \
	     ('Dance Crew',1),('Battle Rap',2),('Acoustic Band',3) \
	     ON CONFLICT (name) DO NOTHING;"
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO candidates (category, name, sort_order) VALUES \
	     ('KING','Aung Aung',1),('KING','Zaw Zaw',2), \
	     ('QUEEN','Su Su',1),('QUEEN','Mya Mya',2), \
	     ('PRINCE','Ko Ko',1),('PRINCE','Min Min',2), \
	     ('PRINCESS','Hnin Hnin',1),('PRINCESS','Thiri',2);"
	@printf 'admin\nsupersecret1\nsupersecret1\n' | \
	  $(COMPOSE_DEV) run --rm --no-deps -T --entrypoint /seedadmin service >/dev/null 2>&1
	@$(COMPOSE_DEV) restart service >/dev/null 2>&1
	@echo "Seeded. Student 6876 / admin:admin (supersecret1)"

# ---- Service (Go, no container) ----
run: ## Run Go API locally
	cd service && go run ./cmd/api

build: ## Build Go binaries into service/bin/
	cd service && go build -o bin/api ./cmd/api && go build -o bin/seedadmin ./cmd/seedadmin

test: ## Run all Go tests
	cd service && go test ./...

fmt: ## gofmt + go vet
	cd service && gofmt -w . && go vet ./...

tidy: ## go mod tidy
	cd service && go mod tidy

db-shell: ## psql into dev database
	docker exec -it voting-dev-db-1 psql -U voting -d voting

# ---- Client ----
client-install: ## Install client deps
	cd client && npm install

client-dev: ## Run Vite dev server (LAN-accessible)
	cd client && npm run dev

client-build: ## Production build of client
	cd client && npm run build

# ---- Housekeeping ----
clean: ## Remove build artifacts
	rm -rf service/bin client/dist client/tsconfig.tsbuildinfo
