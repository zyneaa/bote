.DEFAULT_GOAL := help
COMPOSE_DEV  := docker compose -f infra/docker-compose.dev.yml
COMPOSE_PROD := docker compose -f infra/docker-compose.yml
LAN_IP        = $$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $$1}')

.PHONY: help up lan down logs ps prod seed seed-local seed-demo seed-esports run build test \
        client-dev client-build client-install fmt tidy clean db-shell

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

# ---- Docker stacks ----
up: ## Start dev stack (build + detach)
	$(COMPOSE_DEV) up -d --build

lan: ## Start dev stack and print the network URL for other devices
	$(COMPOSE_DEV) up -d --build >/dev/null
	@IP=$(LAN_IP); \
	  echo ""; \
	  echo "  On other devices (same network):"; \
	  echo "    http://$$IP:5173"; \
	  echo "  Admin: http://$$IP:5173/admin"; \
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

seed-esports: ## Demo e-sports teams, standings (W/L/Pts) and brackets
	@docker exec -i voting-dev-db-1 psql -U voting -d voting < scripts/seed-esports-demo.sql >/dev/null
	@$(COMPOSE_DEV) restart service >/dev/null 2>&1
	@echo "Seeded e-sports teams, standings and brackets."

seed-demo: ## Demo students + performances + candidates + admin (admin / supersecret1)
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO students (student_id,name,nrc) VALUES \
	     ('6876','Mg Htet Myet Lynn','062526'), \
	     ('7001','Aye Chan','010101'), \
	     ('7002','Su Su','020202') ON CONFLICT DO NOTHING;"
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO performances (name, sort_order) VALUES \
	     ('Dance Crew',1),('Battle Rap',2),('Acoustic Band',3) \
	     ON CONFLICT (name) DO NOTHING;"
	@docker exec voting-dev-db-1 psql -U voting -d voting -q -c \
	  "INSERT INTO candidates (category, name, sort_order) VALUES \
	     ('KING','Aung Aung',1),('KING','Zaw Zaw',2), \
	     ('QUEEN','Su Su',1),('QUEEN','Mya Mya',2), \
	     ('PRINCE','Ko Ko',1),('PRINCE','Min Min',2), \
	     ('PRINCESS','Hnin Hnin',1),('PRINCESS','Thiri',2), \
	     ('SINGER','Nay Lin',1),('SINGER','Phyu Phyu',2);"
	@printf 'admin\nsupersecret1\nsupersecret1\n' | \
	  $(COMPOSE_DEV) run --rm --no-deps -T --entrypoint /seedadmin service >/dev/null 2>&1
	@$(COMPOSE_DEV) restart service >/dev/null 2>&1
	@echo "Seeded. Student 6876 / admin:admin (supersecret1)"

# ---- Service (Go, no container) ----
run: ## Run Go API locally
	cd service && go run ./cmd/api

build: ## Build Go binaries into service/bin/
	cd service && CGO_ENABLED=0 go build -tags nodynamic -o bin/api ./cmd/api && CGO_ENABLED=0 go build -tags nodynamic -o bin/seedadmin ./cmd/seedadmin

test: ## Run all Go tests
	cd service && go test -tags nodynamic ./...

fmt: ## gofmt + go vet
	cd service && gofmt -w . && go vet ./...

tidy: ## go mod tidy
	cd service && go mod tidy

db-shell: ## psql into dev database
	docker exec -it voting-dev-db-1 psql -U voting -d voting

# ---- Client ----
client-install: ## Install client deps
	cd client && npm install

client-dev: ## Run Vite dev server (network-accessible)
	cd client && npm run dev

client-build: ## Production build of client
	cd client && npm run build

# ---- Housekeeping ----
clean: ## Remove build artifacts
	rm -rf service/bin client/dist client/tsconfig.tsbuildinfo
