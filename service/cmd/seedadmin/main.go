// Interactive admin seeder: prompts for username + hidden password (with confirmation),
// bcrypt-hashes it, and upserts the admin row.
//
//	go run ./cmd/seedadmin
//	DATABASE_URL=... go run ./cmd/seedadmin
package main

import (
	"bufio"
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
	"golang.org/x/term"
)

func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	url := os.Getenv("DATABASE_URL")
	if url == "" {
		url = "postgres://voting:voting@localhost:5432/voting?sslmode=disable"
	}
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		fatal("connect", err)
	}
	defer pool.Close()
	if err := pool.Ping(ctx); err != nil {
		fatal("ping", err)
	}
	if _, err := pool.Exec(ctx, `CREATE TABLE IF NOT EXISTS admins (
		username TEXT PRIMARY KEY,
		student_id TEXT NOT NULL DEFAULT '',
		name TEXT NOT NULL DEFAULT '',
		nrc TEXT NOT NULL DEFAULT '',
		password_hash TEXT NOT NULL,
		created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
		updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`); err != nil {
		fatal("ensure schema", err)
	}

	in := bufio.NewReader(os.Stdin)

	username := strings.TrimSpace(prompt(in, "Admin username: "))
	if username == "" {
		fatal("", errors.New("username is required"))
	}

	var existing bool
	_ = pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM admins WHERE username=$1)`, username).Scan(&existing)
	if existing {
		fmt.Println("Admin already exists — password will be replaced.")
	}

	pass1 := readPassword(in, "Password: ")
	if len(pass1) < 8 {
		fatal("", errors.New("password must be at least 8 characters"))
	}
	pass2 := readPassword(in, "Confirm password: ")
	if pass1 != pass2 {
		fatal("", errors.New("passwords do not match"))
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(pass1), 12)
	if err != nil {
		fatal("hash", err)
	}

	_, err = pool.Exec(ctx,
		`INSERT INTO admins (username, password_hash) VALUES ($1,$2)
		 ON CONFLICT (username) DO UPDATE SET password_hash=EXCLUDED.password_hash, updated_at=now()`,
		username, string(hash))
	if err != nil {
		fatal("upsert", err)
	}
	fmt.Printf("✓ admin %q saved\n", username)
}

func prompt(in *bufio.Reader, label string) string {
	fmt.Print(label)
	s, _ := in.ReadString('\n')
	return strings.TrimRight(s, "\r\n")
}

func readPassword(in *bufio.Reader, label string) string {
	fmt.Print(label)
	if fd := int(os.Stdin.Fd()); term.IsTerminal(fd) {
		b, err := term.ReadPassword(fd)
		fmt.Println()
		if err == nil {
			return string(b)
		}
	}
	return prompt(in, "")
}

func fatal(stage string, err error) {
	if stage != "" {
		fmt.Fprintf(os.Stderr, "✗ %s: %v\n", stage, err)
	} else {
		fmt.Fprintf(os.Stderr, "✗ %v\n", err)
	}
	os.Exit(1)
}
