package httpapi

import (
	"context"
	"encoding/json"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"voting/service/internal/config"
	"voting/service/internal/eventlog"
	"voting/service/internal/flusher"
	"voting/service/internal/store"
)

type API struct {
	Pool    *pgxpool.Pool
	Store   *store.Store
	Logs    *eventlog.Log
	Flusher *flusher.Flusher
	Cfg     config.Config
	secret  []byte
}

func New(pool *pgxpool.Pool, st *store.Store, logs *eventlog.Log, fl *flusher.Flusher, cfg config.Config) *API {
	return &API{Pool: pool, Store: st, Logs: logs, Flusher: fl, Cfg: cfg, secret: []byte(cfg.SessionSecret)}
}

func (a *API) Routes() http.Handler {
	mux := http.NewServeMux()

	// Per-IP token buckets. Scan is the tightest (kiosk hammering); admin login is
	// brute-force sensitive; general API is generous.
	scanLimiter := newLimiter(5, 20)     // 5 scans/sec, burst 20
	loginLimiter := newLimiter(0.2, 5)   // 1 login / 5s, burst 5
	generalLimiter := newLimiter(20, 80) // 20 req/sec, burst 80

	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		if err := a.Pool.Ping(ctx); err != nil {
			writeErr(w, http.StatusServiceUnavailable, "db down")
			return
		}
		writeJSON(w, 200, map[string]string{"status": "ok"})
	})

	// Public state
	mux.HandleFunc("GET /api/state", rateLimit(generalLimiter, a.publicState))

	// Student
	mux.HandleFunc("POST /api/auth/scan", rateLimit(scanLimiter, a.scan))
	mux.HandleFunc("GET /api/me", rateLimit(generalLimiter, a.me))
	mux.HandleFunc("POST /api/vote", rateLimit(generalLimiter, a.vote))

	// Admin
	mux.HandleFunc("POST /api/admin/login", rateLimit(loginLimiter, a.adminLogin))
	mux.HandleFunc("POST /api/admin/logout", rateLimit(generalLimiter, a.adminLogout))
	mux.HandleFunc("GET /api/admin/overview", rateLimit(generalLimiter, a.adminOverview))
	mux.HandleFunc("POST /api/admin/settings", rateLimit(generalLimiter, a.adminSettings))
	mux.HandleFunc("POST /api/admin/performances", rateLimit(generalLimiter, a.adminCreatePerf))
	mux.HandleFunc("PUT /api/admin/performances/{id}", rateLimit(generalLimiter, a.adminUpdatePerf))
	mux.HandleFunc("DELETE /api/admin/performances/{id}", rateLimit(generalLimiter, a.adminDeletePerf))
	mux.HandleFunc("POST /api/admin/candidates", rateLimit(generalLimiter, a.adminCreateCandidate))
	mux.HandleFunc("PUT /api/admin/candidates/{id}", rateLimit(generalLimiter, a.adminUpdateCandidate))
	mux.HandleFunc("DELETE /api/admin/candidates/{id}", rateLimit(generalLimiter, a.adminDeleteCandidate))
	mux.HandleFunc("POST /api/admin/upload", rateLimit(generalLimiter, a.adminUpload))
	mux.HandleFunc("POST /api/admin/flush", rateLimit(generalLimiter, a.adminFlush))
	mux.HandleFunc("POST /api/admin/voters/reload", rateLimit(generalLimiter, a.adminReloadVoters))
	mux.HandleFunc("GET /api/admin/activity", rateLimit(generalLimiter, a.adminActivity))
	mux.HandleFunc("GET /api/admin/logs", rateLimit(generalLimiter, a.adminLogs))
	// WebSocket stream: auth is validated inside the handler (browser WS can't send
	// headers) and it is NOT wrapped in CORS/logging so the connection can hijack.
	mux.HandleFunc("GET /api/admin/logs/ws", a.adminLogsWS)
	mux.HandleFunc("GET /api/admin/results", rateLimit(generalLimiter, a.adminResults))
	mux.HandleFunc("GET /api/admin/voters", rateLimit(generalLimiter, a.adminSearchVoters))
	mux.HandleFunc("GET /api/admin/voters/{id}/votes", rateLimit(generalLimiter, a.adminVoterVotes))
	mux.HandleFunc("POST /api/admin/voters", rateLimit(generalLimiter, a.adminCreateVoter))
	mux.HandleFunc("DELETE /api/admin/voters/{id}", rateLimit(generalLimiter, a.adminDeleteVoter))

	// Static uploads
	mux.Handle("GET /uploads/", http.StripPrefix("/uploads/", http.FileServer(http.Dir(a.Cfg.UploadDir))))

	// WS routes must reach the raw ResponseWriter (needs Hijacker); everything else
	// goes through CORS + logging.
	outer := http.NewServeMux()
	outer.HandleFunc("GET /api/admin/logs/ws", a.adminLogsWS)
	outer.Handle("/", a.withCORS(a.withLogging(mux)))
	return outer
}

// ---- helpers ----

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

func decode(r *http.Request, v any) error {
	defer r.Body.Close()
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20)).Decode(v)
}
