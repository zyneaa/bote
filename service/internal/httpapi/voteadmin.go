package httpapi

import (
	"net/http"
)

/* ---------------- admin vote reset ---------------- */

// adminClearVotes wipes all ballots, tallies and manual adjustments.
func (a *API) adminClearVotes(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	ctx := r.Context()
	tx, err := a.Pool.Begin(ctx)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(ctx)
	if _, err := tx.Exec(ctx, `DELETE FROM votes`); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(ctx, `DELETE FROM tallies`); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(ctx, `DELETE FROM vote_adjustments`); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := tx.Commit(ctx); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.ClearVotes()
	a.logAdmin(usernameOf(r, a), "closed the book · clear all votes")
	writeJSON(w, 200, map[string]string{"status": "cleared"})
}
