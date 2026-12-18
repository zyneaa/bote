package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"voting/service/internal/config"
	"voting/service/internal/db"
	"voting/service/internal/eventlog"
	"voting/service/internal/flusher"
	"voting/service/internal/httpapi"
	"voting/service/internal/store"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))
	cfg := config.Load()

	// Container healthcheck mode: exit 0 if /api/health is 200.
	if len(os.Args) > 1 && os.Args[1] == "-healthcheck" {
		os.Exit(healthcheck(cfg.Addr))
	}

	root, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := db.Connect(root, cfg.DatabaseURL)
	if err != nil {
		slog.Error("db connect failed", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	if err := db.Migrate(root, pool); err != nil {
		slog.Error("migrate failed", "err", err)
		os.Exit(1)
	}

	st := store.New([]byte(cfg.VoterPepper))
	if err := st.LoadAll(root, pool); err != nil {
		slog.Error("cache load failed", "err", err)
		os.Exit(1)
	}

	// Background flusher; ctx cancelled on SIGINT/SIGTERM triggers a final flush.
	flushCtx, stopFlush := context.WithCancel(context.Background())
	logs := eventlog.New()
	fl := &flusher.Flusher{Pool: pool, Store: st, Logs: logs, Interval: cfg.FlushInterval, Log: slog.Default(), Done: make(chan struct{})}
	go fl.Run(flushCtx)

	api := httpapi.New(pool, st, logs, fl, cfg)
	srv := &http.Server{
		Addr:              cfg.Addr,
		Handler:           api.Routes(),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		slog.Info("listening", "addr", cfg.Addr, "flush_interval", cfg.FlushInterval.String())
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("http server failed", "err", err)
			stop()
		}
	}()

	<-root.Done()
	slog.Info("shutdown requested, flushing")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)

	stopFlush() // Run() performs the final flush before returning
	select {
	case <-fl.Done:
	case <-time.After(20 * time.Second):
		slog.Warn("final flush timed out")
	}
	slog.Info("shutdown complete")
}

func healthcheck(addr string) int {
	host := addr
	if strings.HasPrefix(host, ":") {
		host = "127.0.0.1" + host
	}
	c := http.Client{Timeout: 2 * time.Second}
	resp, err := c.Get("http://" + host + "/api/health")
	if err != nil || resp.StatusCode != http.StatusOK {
		return 1
	}
	return 0
}
