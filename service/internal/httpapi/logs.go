package httpapi

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"

	"voting/service/internal/eventlog"
)

// adminLogs returns persisted history (paginated, newest first) optionally
// filtered by q (matches message / category / voter_hash / actor).
func (a *API) adminLogs(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	like := "%" + q + "%"
	limit := clampInt(atoiOr(r.URL.Query().Get("limit"), 100), 1, 500)

	rows, err := a.Pool.Query(r.Context(),
		`SELECT id, at, kind, message, category, target_id, voter_hash, actor
		 FROM event_log
		 WHERE $1='' OR message ILIKE $2 OR category ILIKE $2 OR voter_hash ILIKE $2 OR actor ILIKE $2
		 ORDER BY id DESC LIMIT $3`, q, like, limit)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()

	out := []eventlog.Event{}
	for rows.Next() {
		var e eventlog.Event
		var kind string
		if err := rows.Scan(&e.ID, &e.At, &kind, &e.Message, &e.Category, &e.TargetID, &e.VoterHash, &e.Actor); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		e.Kind = eventlog.Kind(kind)
		out = append(out, e)
	}
	writeJSON(w, 200, out)
}

// adminLogsWS streams live events. Auth via ?token= because browsers cannot set
// headers on a WebSocket handshake.
func (a *API) adminLogsWS(w http.ResponseWriter, r *http.Request) {
	tok := r.URL.Query().Get("token")
	s, err := parseToken(a.secret, tok)
	if err != nil || s.Kind != KindAdmin {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
		// Same-origin is enforced by the token; allow LAN origins.
		InsecureSkipVerify: true,
	})
	if err != nil {
		return
	}
	defer conn.CloseNow()

	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	// Replay recent buffer so a fresh subscriber isn't staring at a blank panel.
	for _, e := range a.Logs.Recent() {
		if err := conn.Write(ctx, websocket.MessageText, e.JSON()); err != nil {
			return
		}
	}

	ch, unsub := a.Logs.Subscribe()
	defer unsub()

	// Keepalive ping so intermediaries (Caddy/nginx) don't drop the socket.
	go func() {
		t := time.NewTicker(30 * time.Second)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				if err := conn.Ping(ctx); err != nil {
					cancel()
					return
				}
			}
		}
	}()

	for {
		select {
		case <-ctx.Done():
			return
		case e, ok := <-ch:
			if !ok {
				return
			}
			if err := conn.Write(ctx, websocket.MessageText, e.JSON()); err != nil {
				return
			}
		}
	}
}

// logAdmin records an admin-originated change.
func (a *API) logAdmin(actor, msg string) {
	if a.Logs == nil {
		return
	}
	a.Logs.Add(eventlog.Event{Kind: eventlog.KindAdmin, Message: msg, Actor: actor})
}

// usernameOf extracts the admin username from the request's session token.
func usernameOf(r *http.Request, a *API) string {
	if h := bearerOrCookie(r); h != "" {
		if s, err := parseToken(a.secret, h); err == nil && s.Kind == KindAdmin {
			return s.Sub
		}
	}
	return "admin"
}
