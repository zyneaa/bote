package httpapi

import (
	"context"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"

	"voting/service/internal/store"
)

type adminLoginReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (a *API) adminLogin(w http.ResponseWriter, r *http.Request) {
	var req adminLoginReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	username, err := validUsername(req.Username)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	// Usernames are stored lowercase; mobile keyboards often auto-capitalise the
	// first letter, so normalise before the lookup.
	username = strings.ToLower(username)
	if len(req.Password) > 1024 {
		writeErr(w, 400, "password too long")
		return
	}
	var hash string
	err = a.Pool.QueryRow(r.Context(), `SELECT password_hash FROM admins WHERE username=$1`, username).Scan(&hash)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	tok := a.newToken(KindAdmin, username, a.Cfg.AdminSessionTTL)
	http.SetCookie(w, &http.Cookie{Name: "session", Value: tok, Path: "/", HttpOnly: true, SameSite: http.SameSiteLaxMode})
	a.logAdmin(username, "signed in")
	writeJSON(w, 200, map[string]string{"token": tok, "username": username})
}

func (a *API) adminLogout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{Name: "session", Value: "", Path: "/", MaxAge: -1})
	writeJSON(w, 200, map[string]string{"status": "logged out"})
}

func (a *API) adminOverview(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	allow, perfs, cands := a.Store.State()
	var students, votes int64
	_ = a.Pool.QueryRow(r.Context(), `SELECT COUNT(*) FROM students`).Scan(&students)
	_ = a.Pool.QueryRow(r.Context(), `SELECT COUNT(*) FROM votes`).Scan(&votes)
	writeJSON(w, 200, map[string]any{
		"allow_vote_changes": allow,
		"performances":       perfs,
		"candidates":         cands,
		"projects":           a.Store.Projects(),
		"esports_teams":      a.Store.EsportsTeams(),
		"standings":          a.Store.Standings(),
		"brackets":           a.Store.Brackets(),
		"credits":            a.Store.Credits(),
		"students":           students,
		"votes":              votes,
	})
}

type settingsReq struct {
	AllowVoteChanges *bool `json:"allow_vote_changes"`
}

func (a *API) adminSettings(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req settingsReq
	if err := decode(r, &req); err != nil || req.AllowVoteChanges == nil {
		writeErr(w, 400, "bad request")
		return
	}
	val := "false"
	if *req.AllowVoteChanges {
		val = "true"
	}
	if _, err := a.Pool.Exec(r.Context(),
		`INSERT INTO settings (key, value) VALUES ('allow_vote_changes', $1)
		 ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`, val); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	// Refresh in-memory state immediately so no restart or next tick is needed.
	a.Store.SetAllowChanges(*req.AllowVoteChanges)
	a.logAdmin(usernameOf(r, a), "voting "+map[bool]string{true: "opened", false: "closed"}[*req.AllowVoteChanges])
	writeJSON(w, 200, map[string]bool{"allow_vote_changes": *req.AllowVoteChanges})
}

type perfReq struct {
	Name      string `json:"name"`
	Photo     string `json:"photo"`
	Active    *bool  `json:"active"`
	SortOrder *int   `json:"sort_order"`
}

func (a *API) adminCreatePerf(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req perfReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	name, err := validateText(req.Name, "name", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	p := store.Performance{Name: name, Photo: req.Photo, Active: true}
	if req.Active != nil {
		p.Active = *req.Active
	}
	if req.SortOrder != nil {
		p.SortOrder = *req.SortOrder
	}
	err = a.Pool.QueryRow(r.Context(),
		`INSERT INTO performances (name, photo, active, sort_order) VALUES ($1,$2,$3,$4)
		 RETURNING id, created_at`, p.Name, p.Photo, p.Active, p.SortOrder).Scan(&p.ID, &p.CreatedAt)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetPerformance(p) // cache hook: new performance votable immediately
	a.logAdmin(usernameOf(r, a), "added performance: "+p.Name)
	writeJSON(w, 201, p)
}

func (a *API) adminUpdatePerf(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req perfReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var p store.Performance
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE performances SET
		   name = COALESCE(NULLIF($2,''), name),
		   photo = COALESCE(NULLIF($3,''), photo),
		   active = COALESCE($4, active),
		   sort_order = COALESCE($5, sort_order)
		 WHERE id=$1
		 RETURNING id, name, photo, active, sort_order, created_at`,
		id, strings.TrimSpace(req.Name), req.Photo, req.Active, req.SortOrder).
		Scan(&p.ID, &p.Name, &p.Photo, &p.Active, &p.SortOrder, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetPerformance(p)
	a.logAdmin(usernameOf(r, a), "updated performance: "+p.Name)
	writeJSON(w, 200, p)
}

func (a *API) adminDeletePerf(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	tx, err := a.Pool.Begin(r.Context())
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(r.Context())
	if _, err := tx.Exec(r.Context(), `DELETE FROM votes WHERE category='PERFORMANCE' AND target_id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM tallies WHERE category='PERFORMANCE' AND target_id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM performances WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemovePerformance(id)
	a.logAdmin(usernameOf(r, a), "deleted performance "+id)
	// Reload so any in-memory choices for this performance are dropped from tallies.
	if err := a.Store.LoadAll(r.Context(), a.Pool); err != nil {
		writeErr(w, 500, "cache refresh failed")
		return
	}
	a.logAdmin(usernameOf(r, a), "deleted voter "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

// adminResults returns DB-persisted tallies joined with performance names.
func (a *API) adminResults(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	type row struct {
		Category string `json:"category"`
		TargetID string `json:"target_id"`
		Name     string `json:"name"`
		Photo    string `json:"photo"`
		Votes    int64  `json:"votes"`
	}
	rows, err := a.Pool.Query(ctx,
		`SELECT x.category, x.target_id, x.name, x.photo, COALESCE(t.votes, 0) AS votes
		 FROM (
		   SELECT 'PERFORMANCE'::text AS category, id::text AS target_id, name, photo FROM performances
		   UNION ALL
		   SELECT category::text AS category, id::text AS target_id, name, photo FROM candidates
		 ) x
		 LEFT JOIN tallies t ON t.category = x.category AND t.target_id = x.target_id
		 ORDER BY x.category, votes DESC, x.name`)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()
	out := []row{}
	for rows.Next() {
		var x row
		if err := rows.Scan(&x.Category, &x.TargetID, &x.Name, &x.Photo, &x.Votes); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		out = append(out, x)
	}
	writeJSON(w, 200, out)
}

// adminVotersRange returns real student rows whose id is "<prefix><digits>" with
// the numeric part in [from, to]. Used by the QR ticket studio so printed codes
// always match the stored credentials exactly.
func (a *API) adminVotersRange(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	prefix := strings.ToUpper(strings.TrimSpace(r.URL.Query().Get("prefix")))
	from := atoiOr(r.URL.Query().Get("from"), 0)
	to := atoiOr(r.URL.Query().Get("to"), -1)
	if prefix == "" || from < 0 || to < from || to-from > 2000 {
		writeErr(w, 400, "invalid range")
		return
	}
	rows, err := a.Pool.Query(r.Context(),
		`SELECT student_id, name, nrc FROM students
		 WHERE UPPER(student_id) LIKE $1 || '%'
		 ORDER BY student_id`, prefix)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()
	type item struct {
		StudentID string `json:"student_id"`
		Name      string `json:"name"`
		NRC       string `json:"nrc"`
	}
	out := []item{}
	for rows.Next() {
		var it item
		if err := rows.Scan(&it.StudentID, &it.Name, &it.NRC); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		suffix := strings.TrimPrefix(strings.ToUpper(it.StudentID), prefix)
		n, err := strconv.Atoi(suffix)
		if err != nil || suffix == "" {
			continue
		}
		if n < from || n > to {
			continue
		}
		out = append(out, it)
	}
	if err := rows.Err(); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	writeJSON(w, 200, map[string]any{"items": out})
}

// adminSearchVoters lists students (paginated) filtered by id / name / nrc.
func (a *API) adminSearchVoters(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	q := strings.TrimSpace(r.URL.Query().Get("q"))
	like := "%" + q + "%"
	limit := clampInt(atoiOr(r.URL.Query().Get("limit"), 20), 1, 200)
	offset := maxInt(atoiOr(r.URL.Query().Get("offset"), 0), 0)

	var total int64
	if err := a.Pool.QueryRow(r.Context(),
		`SELECT COUNT(*) FROM students
		 WHERE $1='' OR student_id ILIKE $2 OR name ILIKE $2 OR nrc ILIKE $2`, q, like).Scan(&total); err != nil {
		writeErr(w, 500, "db error")
		return
	}

	rows, err := a.Pool.Query(r.Context(),
		`SELECT student_id, name, nrc, odds, created_at FROM students
		 WHERE $1='' OR student_id ILIKE $2 OR name ILIKE $2 OR nrc ILIKE $2
		 ORDER BY student_id LIMIT $3 OFFSET $4`, q, like, limit, offset)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()
	type voter struct {
		StudentID string    `json:"student_id"`
		Name      string    `json:"name"`
		NRC       string    `json:"nrc"`
		Odds      int       `json:"odds"`
		CreatedAt time.Time `json:"created_at"`
		VoterHash string    `json:"voter_hash"`
	}
	out := []voter{}
	for rows.Next() {
		var v voter
		if err := rows.Scan(&v.StudentID, &v.Name, &v.NRC, &v.Odds, &v.CreatedAt); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		// Same keyed hash used by the cache and stored on votes.
		v.VoterHash = a.Store.HashVoter(v.StudentID, v.NRC)
		out = append(out, v)
	}
	writeJSON(w, 200, map[string]any{
		"items":  out,
		"total":  total,
		"limit":  limit,
		"offset": offset,
	})
}

// adminVoterVotes returns a single student's ballot (category -> target) by
// recomputing their voter_hash. Admin-only; never exposes hashes of others.
func (a *API) adminVoterVotes(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var nrc string
	err := a.Pool.QueryRow(r.Context(), `SELECT nrc FROM students WHERE student_id=$1`, id).Scan(&nrc)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	hash := a.Store.HashVoter(id, nrc)

	// Prefer live in-memory state (includes votes not yet flushed).
	live := a.Store.Choices(hash)
	choices := map[string]string{}
	for c, t := range live {
		choices[string(c)] = t
	}
	// Merge anything persisted that isn't in memory (e.g. after a restart edge).
	rows, err := a.Pool.Query(r.Context(),
		`SELECT category, target_id FROM votes WHERE voter_hash=$1`, hash)
	if err == nil {
		for rows.Next() {
			var cat, tid string
			if rows.Scan(&cat, &tid) == nil {
				if _, ok := choices[cat]; !ok {
					choices[cat] = tid
				}
			}
		}
		rows.Close()
	}

	// Resolve target names/photos for display.
	type picked struct {
		Category string `json:"category"`
		TargetID string `json:"target_id"`
		Name     string `json:"name"`
		Photo    string `json:"photo"`
	}
	out := []picked{}
	for cat, tid := range choices {
		p := picked{Category: cat, TargetID: tid, Name: tid}
		_ = a.Pool.QueryRow(r.Context(),
			`SELECT COALESCE(p.name, c.name, $2), COALESCE(p.photo, c.photo, '')
			 FROM (SELECT 1) z
			 LEFT JOIN performances p ON p.id::text = $1
			 LEFT JOIN candidates c ON c.id::text = $1`,
			tid, tid).Scan(&p.Name, &p.Photo)
		out = append(out, p)
	}
	writeJSON(w, 200, map[string]any{"student_id": id, "choices": out})
}

type createVoterReq struct {
	StudentID string `json:"student_id"`
	Name      string `json:"name"`
	NRC       string `json:"nrc"`
}

func (a *API) adminCreateVoter(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req createVoterReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	if strings.TrimSpace(req.StudentID) == "" || strings.TrimSpace(req.NRC) == "" {
		writeErr(w, 400, "student_id and nrc required")
		return
	}
	id, err := validStudentID(req.StudentID)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	nrc, err := validNRC(req.NRC)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	name, err := validateText(req.Name, "name", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	_, err = a.Pool.Exec(r.Context(),
		`INSERT INTO students (student_id, name, nrc) VALUES ($1,$2,$3)
		 ON CONFLICT (student_id) DO UPDATE SET name=EXCLUDED.name, nrc=EXCLUDED.nrc`,
		id, name, nrc)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	// Cache hook: reload so the new voter is immediately accepted at scan.
	if err := a.Store.LoadAll(r.Context(), a.Pool); err != nil {
		writeErr(w, 500, "cache refresh failed")
		return
	}
	a.logAdmin(usernameOf(r, a), "added voter: "+id+" "+name)
	writeJSON(w, 201, map[string]string{"status": "created"})
}

// batchVoterReq describes a contiguous run of generated credentials:
// IDs are prefix + zero-padded index, NRCs are zero-padded index too.
type batchVoterReq struct {
	Action    string `json:"action"` // "add" | "delete"
	Prefix    string `json:"prefix"` // e.g. "MKPT"
	From      int    `json:"from"`   // inclusive start index (0)
	To        int    `json:"to"`     // inclusive end index (200)
	IDDigits  int    `json:"id_digits"`
	NRCStart  int    `json:"nrc_start"` // value used for the first row's NRC
	NRCDigits int    `json:"nrc_digits"`
	NameFmt   string `json:"name_fmt"` // optional; "full" -> uses the generated ID as the name
}

// adminBatchVoters creates or deletes a contiguous range of student logins in
// one request. The range is bounded so a single call can't run away.
func (a *API) adminBatchVoters(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req batchVoterReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	action := strings.ToLower(strings.TrimSpace(req.Action))
	if action != "add" && action != "delete" {
		writeErr(w, 400, "action must be add or delete")
		return
	}
	prefix, err := validateText(req.Prefix, "prefix", 16)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	for _, r := range prefix {
		if !(r >= '0' && r <= '9') && !(r >= 'A' && r <= 'Z') && !(r >= 'a' && r <= 'z') && r != '-' && r != '_' {
			writeErr(w, 400, "prefix: invalid characters")
			return
		}
	}
	if req.From < 0 || req.To < req.From {
		writeErr(w, 400, "invalid range")
		return
	}
	if req.To-req.From+1 > 2000 {
		writeErr(w, 400, "range too large (max 2000)")
		return
	}
	idDigits := clampInt(req.IDDigits, 1, 12)
	nrcDigits := clampInt(req.NRCDigits, 1, 12)
	if req.NRCStart < 0 {
		req.NRCStart = 0
	}

	// Build the concrete id/nrc pairs for the range.
	type pair struct{ id, nrc string }
	pairs := make([]pair, 0, req.To-req.From+1)
	for i := req.From; i <= req.To; i++ {
		id := prefix + padInt(i, idDigits)
		nrc := padInt(req.NRCStart+i-req.From, nrcDigits)
		pairs = append(pairs, pair{id: id, nrc: nrc})
	}

	ctx := r.Context()
	var affected int64
	tx, err := a.Pool.Begin(ctx)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(ctx)

	if action == "add" {
		for _, p := range pairs {
			name := strings.ToUpper(p.id)
			if _, err := tx.Exec(ctx,
				`INSERT INTO students (student_id, name, nrc) VALUES ($1,$2,$3)
				 ON CONFLICT (student_id) DO UPDATE SET name=EXCLUDED.name, nrc=EXCLUDED.nrc`,
				p.id, name, p.nrc); err != nil {
				writeErr(w, 500, "db error")
				return
			}
			affected++
		}
	} else {
		// Delete votes first (keyed by hash), then the students.
		for _, p := range pairs {
			hash := a.Store.HashVoter(p.id, p.nrc)
			if _, err := tx.Exec(ctx, `DELETE FROM votes WHERE voter_hash=$1`, hash); err != nil {
				writeErr(w, 500, "db error")
				return
			}
			ct, err := tx.Exec(ctx, `DELETE FROM students WHERE student_id=$1`, p.id)
			if err != nil {
				writeErr(w, 500, "db error")
				return
			}
			affected += ct.RowsAffected()
		}
	}

	if err := tx.Commit(ctx); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := a.Store.LoadAll(ctx, a.Pool); err != nil {
		writeErr(w, 500, "cache refresh failed")
		return
	}
	a.logAdmin(usernameOf(r, a), action+" batch voters: "+pairs[0].id+".."+pairs[len(pairs)-1].id)
	writeJSON(w, 200, map[string]any{"action": action, "affected": affected})
}

func (a *API) adminDeleteVoter(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	hash := a.Store.HashVoter(id, "")
	// We can't know nrc here reliably, so delete votes by recomputing after we read nrc.
	var nrc string
	err := a.Pool.QueryRow(r.Context(), `SELECT nrc FROM students WHERE student_id=$1`, id).Scan(&nrc)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	hash = a.Store.HashVoter(id, nrc)
	tx, err := a.Pool.Begin(r.Context())
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(r.Context())
	_, _ = tx.Exec(r.Context(), `DELETE FROM votes WHERE voter_hash=$1`, hash)
	_, _ = tx.Exec(r.Context(), `DELETE FROM students WHERE student_id=$1`, id)
	if err := tx.Commit(r.Context()); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := a.Store.LoadAll(r.Context(), a.Pool); err != nil {
		writeErr(w, 500, "cache refresh failed")
		return
	}
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

// adminFlush immediately pushes all in-memory dirty votes to the database.
func (a *API) adminFlush(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	pending := a.Store.DirtyCount()
	if pending == 0 {
		writeJSON(w, 200, map[string]any{"flushed": 0, "pending": 0})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
	defer cancel()
	n, err := a.Flusher.FlushNow(ctx)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "flush failed: "+err.Error())
		return
	}
	writeJSON(w, 200, map[string]any{"flushed": n, "pending": a.Store.DirtyCount()})
}

func atoiOr(s string, def int) int {
	if n, err := strconv.Atoi(s); err == nil {
		return n
	}
	return def
}

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// padInt renders n zero-padded to at least width digits (extra digits kept).
func padInt(n, width int) string {
	s := strconv.Itoa(n)
	for len(s) < width {
		s = "0" + s
	}
	return s
}

// adminReloadVoters re-reads all valid (student_id, nrc) pairs and recomputes the
// in-memory voter_hash index. Use after bulk-loading students outside the app.
func (a *API) adminReloadVoters(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
	defer cancel()
	if err := a.Store.LoadAll(ctx, a.Pool); err != nil {
		writeErr(w, 500, "reload failed: "+err.Error())
		return
	}
	var students int64
	_ = a.Pool.QueryRow(ctx, `SELECT COUNT(*) FROM students`).Scan(&students)
	a.logAdmin(usernameOf(r, a), "reloaded voter hashes")
	writeJSON(w, 200, map[string]any{"reloaded": students, "at": time.Now()})
}

// adminActivity returns vote counts bucketed over time (from persisted votes),
// for the voting-speed chart. bucket is in seconds (default 300).
func (a *API) adminActivity(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	bucket := clampInt(atoiOr(r.URL.Query().Get("bucket"), 300), 10, 86400)
	mins := clampInt(atoiOr(r.URL.Query().Get("minutes"), 60), 1, 60*24*7)

	rows, err := a.Pool.Query(r.Context(),
		`SELECT to_timestamp(floor(extract(epoch from updated_at) / $1) * $1) AS t,
		        COUNT(*)::bigint
		 FROM votes
		 WHERE updated_at >= now() - make_interval(mins => $2)
		 GROUP BY 1 ORDER BY 1`, bucket, mins)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()
	type point struct {
		T     time.Time `json:"t"`
		Votes int64     `json:"votes"`
	}
	out := []point{}
	for rows.Next() {
		var p point
		if err := rows.Scan(&p.T, &p.Votes); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		out = append(out, p)
	}
	writeJSON(w, 200, map[string]any{"bucket": bucket, "minutes": mins, "points": out})
}
