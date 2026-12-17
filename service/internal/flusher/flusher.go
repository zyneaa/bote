package flusher

import (
	"context"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"voting/service/internal/store"
)

// Flusher periodically persists dirty votes and recounts their tallies in one transaction.
type Flusher struct {
	Pool     *pgxpool.Pool
	Store    *store.Store
	Interval time.Duration
	Log      *slog.Logger
	Done     chan struct{} // closed after Run returns (final flush complete)
	// Trigger asks Run() for an immediate flush; the reply channel carries the result.
	Trigger chan chan flushResult

	once bool
}

type flushResult struct {
	Rows int
	Err  error
}

func (f *Flusher) init() {
	if !f.once {
		f.once = true
		if f.Trigger == nil {
			f.Trigger = make(chan chan flushResult, 4)
		}
	}
}

func (f *Flusher) Run(ctx context.Context) {
	f.init()
	if f.Done != nil {
		defer close(f.Done)
	}
	t := time.NewTicker(f.Interval)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			f.flush(context.Background()) // final flush on shutdown
			return
		case reply := <-f.Trigger:
			n, err := f.flush(ctx)
			reply <- flushResult{Rows: n, Err: err}
		case <-t.C:
			f.flush(ctx)
		}
	}
}

// FlushNow requests an immediate flush and waits for it. Returns rows written.
func (f *Flusher) FlushNow(ctx context.Context) (int, error) {
	f.init()
	reply := make(chan flushResult, 1)
	select {
	case f.Trigger <- reply:
	case <-ctx.Done():
		return 0, ctx.Err()
	}
	select {
	case r := <-reply:
		return r.Rows, r.Err
	case <-ctx.Done():
		return 0, ctx.Err()
	}
}

// flush writes all dirty rows; returns the number written (0 if nothing to do).
func (f *Flusher) flush(ctx context.Context) (int, error) {
	rows := f.Store.DrainDirty()
	if len(rows) == 0 {
		return 0, nil
	}

	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()

	tx, err := f.Pool.Begin(ctx)
	if err != nil {
		f.Log.Error("flush begin failed", "err", err)
		f.Store.Requeue(rows)
		return 0, err
	}
	rollback := func(e error) (int, error) {
		_ = tx.Rollback(ctx)
		f.Store.Requeue(rows)
		return 0, e
	}

	for _, r := range rows {
		if _, err := tx.Exec(ctx,
			`INSERT INTO votes (voter_hash, category, target_id, updated_at)
			 VALUES ($1, $2, $3, now())
			 ON CONFLICT (voter_hash, category)
			 DO UPDATE SET target_id=EXCLUDED.target_id, updated_at=now()`,
			r.VoterHash, string(r.Category), r.TargetID); err != nil {
			f.Log.Error("flush vote failed", "err", err)
			return rollback(err)
		}
	}

	// Recount tallies only for touched categories (self-healing against drift).
	touched := map[store.Category]struct{}{}
	for _, r := range rows {
		touched[r.Category] = struct{}{}
	}
	for cat := range touched {
		if err := recount(ctx, tx, cat); err != nil {
			f.Log.Error("flush tally failed", "err", err)
			return rollback(err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		f.Log.Error("flush commit failed", "err", err)
		f.Store.Requeue(rows)
		return 0, err
	}
	f.Log.Info("flushed votes", "rows", len(rows), "categories", len(touched))
	return len(rows), nil
}

func recount(ctx context.Context, tx pgx.Tx, cat store.Category) error {
	_, err := tx.Exec(ctx,
		`INSERT INTO tallies (category, target_id, votes)
		 SELECT $1, target_id, COUNT(*) FROM votes WHERE category=$1 GROUP BY target_id
		 ON CONFLICT (category, target_id) DO UPDATE SET votes=EXCLUDED.votes`,
		string(cat))
	return err
}
