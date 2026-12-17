package config

import (
	"fmt"
	"os"
	"strconv"
	"time"
)

type Config struct {
	Addr            string
	DatabaseURL     string
	VoterPepper     string // HMAC key for voter_hash. MUST stay stable across restarts.
	SessionSecret   string
	FlushInterval   time.Duration
	CORSOrigins     string
	UploadDir       string
	AdminSessionTTL time.Duration
}

func Load() Config {
	c := Config{
		Addr:            env("ADDR", ":8080"),
		DatabaseURL:     env("DATABASE_URL", "postgres://voting:voting@localhost:5432/voting?sslmode=disable"),
		VoterPepper:     env("VOTER_PEPPER", "dev-pepper-change-me"),
		SessionSecret:   env("SESSION_SECRET", "dev-session-secret-change-me"),
		FlushInterval:   time.Duration(envInt("FLUSH_INTERVAL_SECONDS", 60)) * time.Second,
		CORSOrigins:     env("CORS_ORIGINS", "http://localhost:5173"),
		UploadDir:       env("UPLOAD_DIR", "./data/uploads"),
		AdminSessionTTL: 8 * time.Hour,
	}
	// Weak/shared secrets break voter_hash or token integrity; refuse in prod.
	if os.Getenv("GO_ENV") == "production" {
		if len(c.VoterPepper) < 32 || len(c.SessionSecret) < 32 || c.VoterPepper == "dev-pepper-change-me" || c.SessionSecret == "dev-session-secret-change-me" {
			fmt.Fprintln(os.Stderr, "refusing to start: set VOTER_PEPPER and SESSION_SECRET to 32+ char secrets in production")
			os.Exit(1)
		}
	}
	return c
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func envInt(k string, def int) int {
	if v := os.Getenv(k); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}
