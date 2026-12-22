package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"

	"voting/service/internal/store"
)

// strPtr returns a trimmed pointer for partial-update COALESCE semantics:
// an empty input yields nil so the column is left unchanged; otherwise the
// trimmed value is written.
func strPtr(s string) *string {
	t := strings.TrimSpace(s)
	if t == "" {
		return nil
	}
	return &t
}

// textPtr keeps an explicitly-provided value, including an empty string, so a
// field can be cleared via PATCH. A nil input means "not provided" and the
// column is left unchanged.
func textPtr(s *string) *string {
	if s == nil {
		return nil
	}
	t := strings.TrimSpace(*s)
	return &t
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return strings.TrimSpace(*s)
}

/* ---------------- public (display-only) ---------------- */
// showcaseState returns projects, e-sports teams and bracket standings for the
// public showcase pages. Nothing here is votable.
func (a *API) showcaseState(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, 200, map[string]any{
		"projects":      a.Store.Projects(),
		"esports_teams": a.Store.EsportsTeams(),
		"standings":     a.Store.Standings(),
		"brackets":      a.Store.Brackets(),
	})
}

/* ---------------- projects ---------------- */

type projectReq struct {
	Name        string   `json:"name"`
	CoverPhoto  string   `json:"cover_photo"`
	Description string   `json:"description"`
	Team        string   `json:"team"`
	Members     string   `json:"members"`
	Photos      []string `json:"photos"`
	Active      *bool    `json:"active"`
	SortOrder   *int     `json:"sort_order"`
}

// replaceProjectPhotos rewrites the gallery for a project to exactly the given
// ordered list (used within a transaction).
func replaceProjectPhotos(tx pgx.Tx, r *http.Request, projectID string, photos []string) error {
	if _, err := tx.Exec(r.Context(), `DELETE FROM project_photos WHERE project_id=$1`, projectID); err != nil {
		return err
	}
	for i, ph := range photos {
		ph = strings.TrimSpace(ph)
		if ph == "" {
			continue
		}
		if _, err := tx.Exec(r.Context(),
			`INSERT INTO project_photos (project_id, photo, sort_order) VALUES ($1,$2,$3)`,
			projectID, ph, i); err != nil {
			return err
		}
	}
	return nil
}

func (a *API) adminCreateProject(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req projectReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	name, err := validateText(req.Name, "name", 160)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	p := store.Project{
		Name:        name,
		CoverPhoto:  strings.TrimSpace(req.CoverPhoto),
		Description: strings.TrimSpace(req.Description),
		Team:        strings.TrimSpace(req.Team),
		Members:     strings.TrimSpace(req.Members),
		Photos:      []string{},
		Active:      true,
	}
	if req.Active != nil {
		p.Active = *req.Active
	}
	if req.SortOrder != nil {
		p.SortOrder = *req.SortOrder
	}

	tx, err := a.Pool.Begin(r.Context())
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(r.Context())
	if err := tx.QueryRow(r.Context(),
		`INSERT INTO projects (name, cover_photo, description, team, members, active, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7)
		 RETURNING id, created_at`,
		p.Name, p.CoverPhoto, p.Description, p.Team, p.Members, p.Active, p.SortOrder).Scan(&p.ID, &p.CreatedAt); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := replaceProjectPhotos(tx, r, p.ID, req.Photos); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	for _, ph := range req.Photos {
		if s := strings.TrimSpace(ph); s != "" {
			p.Photos = append(p.Photos, s)
		}
	}
	a.Store.SetProject(p)
	a.logAdmin(usernameOf(r, a), "added project: "+p.Name)
	writeJSON(w, 201, p)
}

func (a *API) adminUpdateProject(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req projectReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	tx, err := a.Pool.Begin(r.Context())
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(r.Context())

	var p store.Project
	err = tx.QueryRow(r.Context(),
		`UPDATE projects SET
		   name = COALESCE(NULLIF($2,''), name),
		   cover_photo = COALESCE($3, cover_photo),
		   description = COALESCE($4, description),
		   team = COALESCE($5, team),
		   members = COALESCE($6, members),
		   active = COALESCE($7, active),
		   sort_order = COALESCE($8, sort_order)
		 WHERE id=$1
		 RETURNING id, name, cover_photo, description, team, members, active, sort_order, created_at`,
		id, strings.TrimSpace(req.Name), strPtr(req.CoverPhoto), strPtr(req.Description), strPtr(req.Team), strPtr(req.Members), req.Active, req.SortOrder).
		Scan(&p.ID, &p.Name, &p.CoverPhoto, &p.Description, &p.Team, &p.Members, &p.Active, &p.SortOrder, &p.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	// Only rewrite the gallery when the caller sent a photos list.
	if req.Photos != nil {
		if err := replaceProjectPhotos(tx, r, p.ID, req.Photos); err != nil {
			writeErr(w, 500, "db error")
			return
		}
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if cur, ok := a.Store.Project(p.ID); ok {
		if req.Photos == nil {
			p.Photos = cur.Photos
		} else {
			for _, ph := range req.Photos {
				if s := strings.TrimSpace(ph); s != "" {
					p.Photos = append(p.Photos, s)
				}
			}
		}
	}
	if p.Photos == nil {
		p.Photos = []string{}
	}
	a.Store.SetProject(p)
	a.logAdmin(usernameOf(r, a), "updated project: "+p.Name)
	writeJSON(w, 200, p)
}

func (a *API) adminDeleteProject(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM projects WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveProject(id)
	a.logAdmin(usernameOf(r, a), "deleted project "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

/* ---------------- e-sports teams ---------------- */

type teamReq struct {
	Name        string          `json:"name"`
	Logo        string          `json:"logo"`
	Game        string          `json:"game"`
	Members     string          `json:"members"`
	RosterPhoto string          `json:"roster_photo"`
	Won         *int            `json:"won"`
	Lost        *int            `json:"lost"`
	Points      *int            `json:"points"`
	Commander   *string         `json:"commander"`
	GameNumber  *string         `json:"game_number"`
	Semester    *string         `json:"semester"`
	Role        *string         `json:"role"`
	RealName    *string         `json:"real_name"`
	Players     *[]store.Player `json:"players"`
	League      *string         `json:"league"`
	Active      *bool           `json:"active"`
	SortOrder   *int            `json:"sort_order"`
}

func (a *API) adminCreateTeam(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req teamReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	name, err := validateText(req.Name, "name", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	t := store.EsportsTeam{
		Name:        name,
		Logo:        strings.TrimSpace(req.Logo),
		Game:        strings.TrimSpace(req.Game),
		Members:     strings.TrimSpace(req.Members),
		RosterPhoto: strings.TrimSpace(req.RosterPhoto),
		Commander:   deref(req.Commander),
		GameNumber:  deref(req.GameNumber),
		Semester:    deref(req.Semester),
		Role:        deref(req.Role),
		RealName:    deref(req.RealName),
		League:      deref(req.League),
		Active:      true,
	}
	if req.Players != nil {
		t.Players = *req.Players
	}
	if t.Players == nil {
		t.Players = []store.Player{}
	}
	if req.Won != nil {
		t.Won = *req.Won
	}
	if req.Lost != nil {
		t.Lost = *req.Lost
	}
	if req.Points != nil {
		t.Points = *req.Points
	}
	if req.Active != nil {
		t.Active = *req.Active
	}
	if req.SortOrder != nil {
		t.SortOrder = *req.SortOrder
	}
	playersJSON, err := json.Marshal(t.Players)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	err = a.Pool.QueryRow(r.Context(),
		`INSERT INTO esports_teams (name, logo, game, members, roster_photo, won, lost, points, commander, game_number, semester, role, real_name, players, league, active, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
		 RETURNING id, created_at`,
		t.Name, t.Logo, t.Game, t.Members, t.RosterPhoto, t.Won, t.Lost, t.Points, t.Commander, t.GameNumber, t.Semester, t.Role, t.RealName, playersJSON, t.League, t.Active, t.SortOrder).Scan(&t.ID, &t.CreatedAt)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetEsportsTeam(t)
	a.logAdmin(usernameOf(r, a), "added e-sports team: "+t.Name)
	writeJSON(w, 201, t)
}

func (a *API) adminUpdateTeam(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req teamReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var playersArg any
	if req.Players != nil {
		b, err := json.Marshal(*req.Players)
		if err != nil {
			writeErr(w, 500, "db error")
			return
		}
		playersArg = b
	}
	var t store.EsportsTeam
	var playersJSON []byte
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE esports_teams SET
		   name = COALESCE(NULLIF($2,''), name),
		   logo = COALESCE($3, logo),
		   game = COALESCE($4, game),
		   members = COALESCE($5, members),
		   roster_photo = COALESCE($6, roster_photo),
		   won = COALESCE($7, won),
		   lost = COALESCE($8, lost),
		   points = COALESCE($9, points),
		   commander = COALESCE($10, commander),
		   game_number = COALESCE($11, game_number),
		   semester = COALESCE($12, semester),
		   role = COALESCE($13, role),
		   real_name = COALESCE($14, real_name),
		   league = COALESCE($15, league),
		   active = COALESCE($16, active),
		   sort_order = COALESCE($17, sort_order),
		   players = COALESCE($18, players)
		 WHERE id=$1
		 RETURNING id, name, logo, game, members, roster_photo, won, lost, points, commander, game_number, semester, role, real_name, players, league, active, sort_order, created_at`,
		id, strings.TrimSpace(req.Name), strPtr(req.Logo), strPtr(req.Game), strPtr(req.Members), strPtr(req.RosterPhoto), req.Won, req.Lost, req.Points, textPtr(req.Commander), textPtr(req.GameNumber), textPtr(req.Semester), textPtr(req.Role), textPtr(req.RealName), textPtr(req.League), req.Active, req.SortOrder, playersArg).
		Scan(&t.ID, &t.Name, &t.Logo, &t.Game, &t.Members, &t.RosterPhoto, &t.Won, &t.Lost, &t.Points, &t.Commander, &t.GameNumber, &t.Semester, &t.Role, &t.RealName, &playersJSON, &t.League, &t.Active, &t.SortOrder, &t.CreatedAt)
	if len(playersJSON) > 0 {
		_ = json.Unmarshal(playersJSON, &t.Players)
	}
	if t.Players == nil {
		t.Players = []store.Player{}
	}
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetEsportsTeam(t)
	a.logAdmin(usernameOf(r, a), "updated e-sports team: "+t.Name)
	writeJSON(w, 200, t)
}

func (a *API) adminDeleteTeam(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM esports_teams WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveEsportsTeam(id)
	a.logAdmin(usernameOf(r, a), "deleted e-sports team "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

/* ---------------- standings ---------------- */

type standingReq struct {
	Rank      *int   `json:"rank"`
	Team      string `json:"team"`
	Game      string `json:"game"`
	Stage     string `json:"stage"`
	Played    *int   `json:"played"`
	Won       *int   `json:"won"`
	Lost      *int   `json:"lost"`
	Points    *int   `json:"points"`
	Game1     *int   `json:"game1"`
	Game2     *int   `json:"game2"`
	Game3     *int   `json:"game3"`
	SortOrder *int   `json:"sort_order"`
}

func (a *API) adminCreateStanding(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req standingReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	team, err := validateText(req.Team, "team", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	st := store.Standing{Team: team, Game: strings.TrimSpace(req.Game), Stage: strings.TrimSpace(req.Stage)}
	if st.Stage == "" {
		st.Stage = "group"
	}
	if req.Rank != nil {
		st.Rank = *req.Rank
	}
	if req.Played != nil {
		st.Played = *req.Played
	}
	if req.Won != nil {
		st.Won = *req.Won
	}
	if req.Lost != nil {
		st.Lost = *req.Lost
	}
	if req.Points != nil {
		st.Points = *req.Points
	}
	if req.Game1 != nil {
		st.Game1 = *req.Game1
	}
	if req.Game2 != nil {
		st.Game2 = *req.Game2
	}
	if req.Game3 != nil {
		st.Game3 = *req.Game3
	}
	if req.SortOrder != nil {
		st.SortOrder = *req.SortOrder
	}
	err = a.Pool.QueryRow(r.Context(),
		`INSERT INTO standings (rank, team, game, stage, played, won, lost, points, game1, game2, game3, sort_order) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
		 RETURNING id`,
		st.Rank, st.Team, st.Game, st.Stage, st.Played, st.Won, st.Lost, st.Points, st.Game1, st.Game2, st.Game3, st.SortOrder).Scan(&st.ID)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetStanding(st)
	a.logAdmin(usernameOf(r, a), "added standing: "+st.Team)
	writeJSON(w, 201, st)
}

func (a *API) adminUpdateStanding(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req standingReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var st store.Standing
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE standings SET
		   rank = COALESCE($2, rank),
		   team = COALESCE(NULLIF($3,''), team),
		   game = COALESCE(NULLIF($9,''), game),
		   stage = COALESCE(NULLIF($10,''), stage),
		   played = COALESCE($4, played),
		   won = COALESCE($5, won),
		   lost = COALESCE($6, lost),
		   points = COALESCE($7, points),
		   game1 = COALESCE($11, game1),
		   game2 = COALESCE($12, game2),
		   game3 = COALESCE($13, game3),
		   sort_order = COALESCE($8, sort_order)
		 WHERE id=$1
		 RETURNING id, rank, team, game, stage, played, won, lost, points, game1, game2, game3, sort_order`,
		id, req.Rank, strings.TrimSpace(req.Team), req.Played, req.Won, req.Lost, req.Points, req.SortOrder, strings.TrimSpace(req.Game), strings.TrimSpace(req.Stage), req.Game1, req.Game2, req.Game3).
		Scan(&st.ID, &st.Rank, &st.Team, &st.Game, &st.Stage, &st.Played, &st.Won, &st.Lost, &st.Points, &st.Game1, &st.Game2, &st.Game3, &st.SortOrder)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetStanding(st)
	a.logAdmin(usernameOf(r, a), "updated standing: "+st.Team)
	writeJSON(w, 200, st)
}

func (a *API) adminDeleteStanding(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM standings WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveStanding(id)
	a.logAdmin(usernameOf(r, a), "deleted standing "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

/* ---------------- e-sports brackets ---------------- */

type bracketReq struct {
	Game   string  `json:"game"`
	League *string `json:"league"`
	Side   *string `json:"side"`
	Round  *int    `json:"round"`
	Slot   *int    `json:"slot"`
	TeamA  *string `json:"team_a"`
	TeamB  *string `json:"team_b"`
	ScoreA *int    `json:"score_a"`
	ScoreB *int    `json:"score_b"`
}

func (a *API) adminCreateBracket(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req bracketReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	b := store.EsportsBracket{
		Game:   strings.TrimSpace(req.Game),
		League: deref(req.League),
		Side:   deref(req.Side),
		TeamA:  deref(req.TeamA),
		TeamB:  deref(req.TeamB),
	}
	if b.Side == "" {
		b.Side = "upper"
	}
	if req.Round != nil {
		b.Round = *req.Round
	}
	if req.Slot != nil {
		b.Slot = *req.Slot
	}
	if req.ScoreA != nil {
		b.ScoreA = *req.ScoreA
	}
	if req.ScoreB != nil {
		b.ScoreB = *req.ScoreB
	}
	err := a.Pool.QueryRow(r.Context(),
		`INSERT INTO esports_brackets (game, league, side, round, slot, team_a, team_b, score_a, score_b) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
		 RETURNING id, created_at`,
		b.Game, b.League, b.Side, b.Round, b.Slot, b.TeamA, b.TeamB, b.ScoreA, b.ScoreB).Scan(&b.ID, &b.CreatedAt)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetBracket(b)
	a.logAdmin(usernameOf(r, a), "added bracket match: "+b.Game)
	writeJSON(w, 201, b)
}

func (a *API) adminUpdateBracket(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req bracketReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var b store.EsportsBracket
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE esports_brackets SET
		   game = COALESCE(NULLIF($2,''), game),
		   league = COALESCE($3, league),
		   side = COALESCE($4, side),
		   round = COALESCE($5, round),
		   slot = COALESCE($6, slot),
		   team_a = COALESCE($7, team_a),
		   team_b = COALESCE($8, team_b),
		   score_a = COALESCE($9, score_a),
		   score_b = COALESCE($10, score_b)
		 WHERE id=$1
		 RETURNING id, game, league, side, round, slot, team_a, team_b, score_a, score_b, created_at`,
		id, strings.TrimSpace(req.Game), textPtr(req.League), textPtr(req.Side), req.Round, req.Slot, textPtr(req.TeamA), textPtr(req.TeamB), req.ScoreA, req.ScoreB).
		Scan(&b.ID, &b.Game, &b.League, &b.Side, &b.Round, &b.Slot, &b.TeamA, &b.TeamB, &b.ScoreA, &b.ScoreB, &b.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetBracket(b)
	a.logAdmin(usernameOf(r, a), "updated bracket match: "+b.Game)
	writeJSON(w, 200, b)
}

func (a *API) adminDeleteBracket(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM esports_brackets WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveBracket(id)
	a.logAdmin(usernameOf(r, a), "deleted bracket match "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

/* ---------------- bulk purge ---------------- */

// adminPurge deletes every row for a showcase resource. Used by the admin
// "Remove all" buttons and confirmed client-side.
func (a *API) adminPurge(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	resource := r.PathValue("resource")
	category := strings.TrimSpace(r.URL.Query().Get("category"))
	scope := "all"
	var (
		sql   string
		args  []any
		clear func()
	)
	switch resource {
	case "candidates":
		if category != "" {
			sql = `DELETE FROM candidates WHERE category=$1`
			args = []any{category}
			scope = category
			clear = func() { a.Store.PurgeCandidatesInCategory(store.Category(category)) }
		} else {
			sql = `DELETE FROM candidates`
			clear = func() { a.Store.PurgeCandidates() }
		}
	case "performances":
		sql, clear = `DELETE FROM performances`, func() { a.Store.PurgePerformances() }
	case "projects":
		sql, clear = `DELETE FROM projects`, func() { a.Store.PurgeProjects() }
	case "teams":
		if game := strings.TrimSpace(r.URL.Query().Get("game")); game != "" {
			sql = `DELETE FROM esports_teams WHERE game=$1`
			args = []any{game}
			scope = game
			clear = func() { a.Store.PurgeEsportsTeamsInGame(game) }
		} else {
			sql, clear = `DELETE FROM esports_teams`, func() { a.Store.PurgeEsportsTeams() }
		}
	case "standings":
		sql, clear = `DELETE FROM standings`, func() { a.Store.PurgeStandings() }
	case "brackets":
		sql, clear = `DELETE FROM esports_brackets`, func() { a.Store.PurgeBrackets() }
	case "credits":
		sql, clear = `DELETE FROM credits`, func() { a.Store.PurgeCredits() }
	default:
		writeErr(w, 400, "unknown resource")
		return
	}
	if _, err := a.Pool.Exec(r.Context(), sql, args...); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	clear()
	a.logAdmin(usernameOf(r, a), "removed all "+resource+" ("+scope+")")
	writeJSON(w, 200, map[string]string{"status": "purged"})
}
