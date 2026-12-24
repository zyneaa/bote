package store

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type Category string

const (
	Prince         Category = "PRINCE"
	Princess       Category = "PRINCESS"
	King           Category = "KING"
	Queen          Category = "QUEEN"
	Singer         Category = "SINGER"
	PerformanceCat Category = "PERFORMANCE"
)

var Roles = []Category{King, Queen, Prince, Princess, Singer}

var (
	ErrUnknownCategory = errors.New("unknown category")
	ErrChangesDisabled = errors.New("vote changes are disabled")
	ErrVotingClosed    = errors.New("voting is closed")
	ErrNoVoter         = errors.New("unknown voter")
	ErrBadTarget       = errors.New("invalid target")
)

type Performance struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Photo     string    `json:"photo"`
	Active    bool      `json:"active"`
	SortOrder int       `json:"sort_order"`
	CreatedAt time.Time `json:"created_at"`
}

type Candidate struct {
	ID        string    `json:"id"`
	Category  Category  `json:"category"`
	Name      string    `json:"name"`
	Song      string    `json:"song"`
	Photo     string    `json:"photo"`
	Active    bool      `json:"active"`
	SortOrder int       `json:"sort_order"`
	CreatedAt time.Time `json:"created_at"`
}

// Project is a showcase entry (display only, never votable).
type Project struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	CoverPhoto  string    `json:"cover_photo"`
	Description string    `json:"description"`
	Team        string    `json:"team"`
	Members     string    `json:"members"`
	Photos      []string  `json:"photos"`
	Active      bool      `json:"active"`
	SortOrder   int       `json:"sort_order"`
	CreatedAt   time.Time `json:"created_at"`
}

// Player is one roster entry on a team: the in-game name, the real name and the
// in-game role. Used by MLBB teams (stored as a JSON array on the team row).
type Player struct {
	Name     string `json:"name"`
	RealName string `json:"real_name"`
	Role     string `json:"role"`
}

// EsportsTeam is a showcase e-sports team (display only, never votable).
type EsportsTeam struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Logo        string    `json:"logo"`
	Game        string    `json:"game"`
	Members     string    `json:"members"`
	RosterPhoto string    `json:"roster_photo"`
	Won         int       `json:"won"`
	Lost        int       `json:"lost"`
	Points      int       `json:"points"`
	Commander   string    `json:"commander"`
	GameNumber  string    `json:"game_number"`
	Semester    string    `json:"semester"`
	Role        string    `json:"role"`
	RealName    string    `json:"real_name"`
	Players     []Player  `json:"players"`
	League      string    `json:"league"`
	Active      bool      `json:"active"`
	SortOrder   int       `json:"sort_order"`
	CreatedAt   time.Time `json:"created_at"`
}

// Standing is a manual bracket-standings row (display only).
type Standing struct {
	ID        string `json:"id"`
	Rank      int    `json:"rank"`
	Team      string `json:"team"`
	Game      string `json:"game"`
	Stage     string `json:"stage"`
	Played    int    `json:"played"`
	Won       int    `json:"won"`
	Lost      int    `json:"lost"`
	Points    int    `json:"points"`
	Game1     int    `json:"game1"`
	Game2     int    `json:"game2"`
	Game3     int    `json:"game3"`
	SortOrder int    `json:"sort_order"`
}

// EsportsBracket is one knockout matchup slot (display only). Rows are grouped
// by game (and league for MLBB) and laid out into columns per round.
type EsportsBracket struct {
	ID        string    `json:"id"`
	Game      string    `json:"game"`
	League    string    `json:"league"`
	Side      string    `json:"side"`
	Round     int       `json:"round"`
	Slot      int       `json:"slot"`
	TeamA     string    `json:"team_a"`
	TeamB     string    `json:"team_b"`
	ScoreA    int       `json:"score_a"`
	ScoreB    int       `json:"score_b"`
	CreatedAt time.Time `json:"created_at"`
}

// Credit is one event-organiser entry shown on the public credits page.
type Credit struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Semester  string    `json:"semester"`
	JobTitle  string    `json:"job_title"`
	SortOrder int       `json:"sort_order"`
	CreatedAt time.Time `json:"created_at"`
}

type dirtyKey struct {
	VoterHash string
	Category  Category
}
type VoteRow struct {
	VoterHash string
	Category  Category
	TargetID  string
}

// Store holds all mutable voting state in memory. Reads take RLock, writes Lock.
// dirty is rebuilt each flush from deltas applied since the prior flush.
type Store struct {
	mu           sync.RWMutex
	pepper       []byte
	voters       map[string]string // voterHash -> student_id (display/debug only)
	targets      map[Category]map[string]struct{}
	choices      map[string]map[Category]string
	tallies      map[Category]map[string]int64
	dirty        map[dirtyKey]struct{}
	allowChanges bool
	performances map[string]Performance
	candidates   map[Category]map[string]Candidate
	projects     map[string]Project
	esportsTeams map[string]EsportsTeam
	standings    map[string]Standing
	brackets     map[string]EsportsBracket
	credits      map[string]Credit
}

func New(pepper []byte) *Store {
	return &Store{
		pepper:       pepper,
		voters:       map[string]string{},
		targets:      map[Category]map[string]struct{}{},
		choices:      map[string]map[Category]string{},
		tallies:      map[Category]map[string]int64{},
		dirty:        map[dirtyKey]struct{}{},
		allowChanges: true,
		performances: map[string]Performance{},
		candidates:   map[Category]map[string]Candidate{},
		projects:     map[string]Project{},
		esportsTeams: map[string]EsportsTeam{},
		standings:    map[string]Standing{},
		brackets:     map[string]EsportsBracket{},
		credits:      map[string]Credit{},
	}
}

// HashVoter normalises inputs the same way the DB seed/load path does, then HMACs.
func (s *Store) HashVoter(studentID, nrc string) string {
	mac := hmac.New(sha256.New, s.pepper)
	mac.Write([]byte(normID(studentID)))
	mac.Write([]byte{'|'})
	mac.Write([]byte(normNRC(nrc)))
	return hex.EncodeToString(mac.Sum(nil))
}

func normID(s string) string { return strings.ToUpper(strings.TrimSpace(s)) }

func normNRC(s string) string {
	// Only the serial number of the NRC is used. It is the digit run after the
	// type marker "(N)", e.g. "9/Pa Ka Kha(N)062525" -> "062525". When no marker
	// is present (already a bare number) fall back to stripping non-digits.
	if i := strings.LastIndexAny(s, ")"); i >= 0 {
		s = s[i+1:]
	}
	var b strings.Builder
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// LoadAll rebuilds all in-memory state from the database.
func (s *Store) LoadAll(ctx context.Context, pool *pgxpool.Pool) error {
	type voter struct{ id, nrc string }
	voters := map[string]string{}

	rows, err := pool.Query(ctx, `SELECT student_id, nrc FROM students`)
	if err != nil {
		return err
	}
	for rows.Next() {
		var v voter
		if err := rows.Scan(&v.id, &v.nrc); err != nil {
			rows.Close()
			return err
		}
		voters[s.HashVoter(v.id, v.nrc)] = normID(v.id)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}

	perfs := map[string]Performance{}
	prows, err := pool.Query(ctx, `SELECT id, name, photo, active, sort_order, created_at FROM performances`)
	if err != nil {
		return err
	}
	for prows.Next() {
		var p Performance
		if err := prows.Scan(&p.ID, &p.Name, &p.Photo, &p.Active, &p.SortOrder, &p.CreatedAt); err != nil {
			prows.Close()
			return err
		}
		perfs[p.ID] = p
	}
	prows.Close()
	if err := prows.Err(); err != nil {
		return err
	}

	cands := map[Category]map[string]Candidate{}
	crows, err := pool.Query(ctx, `SELECT id, category, name, song, photo, active, sort_order, created_at FROM candidates`)
	if err != nil {
		return err
	}
	for crows.Next() {
		var c Candidate
		if err := crows.Scan(&c.ID, &c.Category, &c.Name, &c.Song, &c.Photo, &c.Active, &c.SortOrder, &c.CreatedAt); err != nil {
			crows.Close()
			return err
		}
		if cands[c.Category] == nil {
			cands[c.Category] = map[string]Candidate{}
		}
		cands[c.Category][c.ID] = c
	}
	crows.Close()
	if err := crows.Err(); err != nil {
		return err
	}

	choices := map[string]map[Category]string{}
	tallies := map[Category]map[string]int64{}
	vrows, err := pool.Query(ctx, `SELECT voter_hash, category, target_id FROM votes`)
	if err != nil {
		return err
	}
	for vrows.Next() {
		var vh string
		var cat Category
		var tid string
		if err := vrows.Scan(&vh, &cat, &tid); err != nil {
			vrows.Close()
			return err
		}
		if choices[vh] == nil {
			choices[vh] = map[Category]string{}
		}
		choices[vh][cat] = tid
		if tallies[cat] == nil {
			tallies[cat] = map[string]int64{}
		}
		tallies[cat][tid]++
	}
	vrows.Close()
	if err := vrows.Err(); err != nil {
		return err
	}

	var allow string
	_ = pool.QueryRow(ctx, `SELECT value FROM settings WHERE key='allow_vote_changes'`).Scan(&allow)

	projects := map[string]Project{}
	pjrows, err := pool.Query(ctx, `SELECT id, name, cover_photo, description, team, members, active, sort_order, created_at FROM projects`)
	if err != nil {
		return err
	}
	for pjrows.Next() {
		var p Project
		if err := pjrows.Scan(&p.ID, &p.Name, &p.CoverPhoto, &p.Description, &p.Team, &p.Members, &p.Active, &p.SortOrder, &p.CreatedAt); err != nil {
			pjrows.Close()
			return err
		}
		p.Photos = []string{}
		projects[p.ID] = p
	}
	pjrows.Close()
	if err := pjrows.Err(); err != nil {
		return err
	}

	phrows, err := pool.Query(ctx, `SELECT project_id, photo FROM project_photos ORDER BY sort_order, id`)
	if err != nil {
		return err
	}
	for phrows.Next() {
		var pid, photo string
		if err := phrows.Scan(&pid, &photo); err != nil {
			phrows.Close()
			return err
		}
		if p, ok := projects[pid]; ok {
			p.Photos = append(p.Photos, photo)
			projects[pid] = p
		}
	}
	phrows.Close()
	if err := phrows.Err(); err != nil {
		return err
	}

	teams := map[string]EsportsTeam{}
	trows, err := pool.Query(ctx, `SELECT id, name, logo, game, members, roster_photo, won, lost, points, commander, game_number, semester, role, real_name, players, league, active, sort_order, created_at FROM esports_teams`)
	if err != nil {
		return err
	}
	for trows.Next() {
		var t EsportsTeam
		var playersJSON []byte
		if err := trows.Scan(&t.ID, &t.Name, &t.Logo, &t.Game, &t.Members, &t.RosterPhoto, &t.Won, &t.Lost, &t.Points, &t.Commander, &t.GameNumber, &t.Semester, &t.Role, &t.RealName, &playersJSON, &t.League, &t.Active, &t.SortOrder, &t.CreatedAt); err != nil {
			trows.Close()
			return err
		}
		if len(playersJSON) > 0 {
			_ = json.Unmarshal(playersJSON, &t.Players)
		}
		if t.Players == nil {
			t.Players = []Player{}
		}
		teams[t.ID] = t
	}
	trows.Close()
	if err := trows.Err(); err != nil {
		return err
	}

	stands := map[string]Standing{}
	srows, err := pool.Query(ctx, `SELECT id, rank, team, game, stage, played, won, lost, points, game1, game2, game3, sort_order FROM standings`)
	if err != nil {
		return err
	}
	for srows.Next() {
		var st Standing
		if err := srows.Scan(&st.ID, &st.Rank, &st.Team, &st.Game, &st.Stage, &st.Played, &st.Won, &st.Lost, &st.Points, &st.Game1, &st.Game2, &st.Game3, &st.SortOrder); err != nil {
			srows.Close()
			return err
		}
		stands[st.ID] = st
	}
	srows.Close()
	if err := srows.Err(); err != nil {
		return err
	}

	brackets := map[string]EsportsBracket{}
	brows, err := pool.Query(ctx, `SELECT id, game, league, side, round, slot, team_a, team_b, score_a, score_b, created_at FROM esports_brackets`)
	if err != nil {
		return err
	}
	for brows.Next() {
		var b EsportsBracket
		if err := brows.Scan(&b.ID, &b.Game, &b.League, &b.Side, &b.Round, &b.Slot, &b.TeamA, &b.TeamB, &b.ScoreA, &b.ScoreB, &b.CreatedAt); err != nil {
			brows.Close()
			return err
		}
		brackets[b.ID] = b
	}
	brows.Close()
	if err := brows.Err(); err != nil {
		return err
	}

	credits := map[string]Credit{}
	crrows, err := pool.Query(ctx, `SELECT id, name, semester, job_title, sort_order, created_at FROM credits`)
	if err != nil {
		return err
	}
	for crrows.Next() {
		var c Credit
		if err := crrows.Scan(&c.ID, &c.Name, &c.Semester, &c.JobTitle, &c.SortOrder, &c.CreatedAt); err != nil {
			crrows.Close()
			return err
		}
		credits[c.ID] = c
	}
	crrows.Close()
	if err := crrows.Err(); err != nil {
		return err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.voters = voters
	s.performances = perfs
	s.candidates = cands
	s.choices = choices
	s.tallies = tallies
	s.projects = projects
	s.esportsTeams = teams
	s.standings = stands
	s.brackets = brackets
	s.credits = credits
	s.allowChanges = allow != "false"
	s.dirty = map[dirtyKey]struct{}{}
	s.rebuildTargetsLocked()
	return nil
}

func (s *Store) rebuildTargetsLocked() {
	s.targets = map[Category]map[string]struct{}{}
	for _, c := range Roles {
		s.targets[c] = map[string]struct{}{}
		for id, cand := range s.candidates[c] {
			if cand.Active {
				s.targets[c][id] = struct{}{}
			}
		}
	}
	s.targets[PerformanceCat] = map[string]struct{}{}
	for id, p := range s.performances {
		if p.Active {
			s.targets[PerformanceCat][id] = struct{}{}
		}
	}
}

// --- voter auth ---

func (s *Store) IsVoter(hash string) bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	_, ok := s.voters[hash]
	return ok
}

// --- state reads ---

func (s *Store) State() (allow bool, perfs []Performance, cands []Candidate) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	allow = s.allowChanges
	perfs = make([]Performance, 0, len(s.performances))
	for _, p := range s.performances {
		perfs = append(perfs, p)
	}
	sort.Slice(perfs, func(i, j int) bool {
		if perfs[i].SortOrder != perfs[j].SortOrder {
			return perfs[i].SortOrder < perfs[j].SortOrder
		}
		return perfs[i].Name < perfs[j].Name
	})
	for _, cat := range Roles {
		for _, c := range s.candidates[cat] {
			cands = append(cands, c)
		}
	}
	if cands == nil {
		cands = []Candidate{}
	}
	sort.Slice(cands, func(i, j int) bool {
		if cands[i].Category != cands[j].Category {
			return catOrder(cands[i].Category) < catOrder(cands[j].Category)
		}
		if cands[i].SortOrder != cands[j].SortOrder {
			return cands[i].SortOrder < cands[j].SortOrder
		}
		return cands[i].Name < cands[j].Name
	})
	return
}

func catOrder(c Category) int {
	for i, r := range Roles {
		if r == c {
			return i
		}
	}
	return len(Roles)
}

// Choices returns a copy of a voter's category -> target map.
func (s *Store) Choices(voterHash string) map[Category]string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := map[Category]string{}
	for c, t := range s.choices[voterHash] {
		out[c] = t
	}
	return out
}

func (s *Store) Tallies() map[Category]map[string]int64 {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make(map[Category]map[string]int64, len(s.tallies))
	for c, m := range s.tallies {
		cp := make(map[string]int64, len(m))
		for k, v := range m {
			cp[k] = v
		}
		out[c] = cp
	}
	return out
}

func (s *Store) AllowChanges() bool {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.allowChanges
}

// --- mutation ---

// CastVote applies a vote to memory and marks it dirty. Returns whether anything changed.
func (s *Store) CastVote(voterHash string, cat Category, target string) (bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.targets[cat]; !ok {
		return false, ErrUnknownCategory
	}
	if _, ok := s.voters[voterHash]; !ok {
		return false, ErrNoVoter
	}
	if _, ok := s.targets[cat][target]; !ok {
		return false, ErrBadTarget
	}

	cur, exists := s.choices[voterHash][cat]
	if exists && cur == target {
		return false, nil // no-op
	}
	// allow_changes=false means voting is CLOSED: no new votes, no changes.
	if !s.allowChanges {
		if exists {
			return false, ErrChangesDisabled
		}
		return false, ErrVotingClosed
	}

	if s.choices[voterHash] == nil {
		s.choices[voterHash] = map[Category]string{}
	}
	s.choices[voterHash][cat] = target

	if s.tallies[cat] == nil {
		s.tallies[cat] = map[string]int64{}
	}
	if exists && cur != "" {
		s.tallies[cat][cur]--
	}
	s.tallies[cat][target]++

	s.dirty[dirtyKey{voterHash, cat}] = struct{}{}
	return true, nil
}

// ClearVotes wipes all in-memory ballots and pending dirty rows. Used by the
// admin "clear all votes" action after the DB tables are cleared.
func (s *Store) ClearVotes() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.choices = map[string]map[Category]string{}
	s.tallies = map[Category]map[string]int64{}
	s.dirty = map[dirtyKey]struct{}{}
}

func (s *Store) SetAllowChanges(v bool) {
	s.mu.Lock()
	s.allowChanges = v
	s.mu.Unlock()
}

func (s *Store) SetPerformance(p Performance) {
	s.mu.Lock()
	s.performances[p.ID] = p
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

func (s *Store) RemovePerformance(id string) {
	s.mu.Lock()
	delete(s.performances, id)
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

func (s *Store) SetCandidate(c Candidate) {
	s.mu.Lock()
	if s.candidates[c.Category] == nil {
		s.candidates[c.Category] = map[string]Candidate{}
	}
	s.candidates[c.Category][c.ID] = c
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

func (s *Store) RemoveCandidate(cat Category, id string) {
	s.mu.Lock()
	delete(s.candidates[cat], id)
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

// --- credits (display-only) ---

// Credits returns all credit entries sorted by sort_order then name.
func (s *Store) Credits() []Credit {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Credit, 0, len(s.credits))
	for _, c := range s.credits {
		out = append(out, c)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].SortOrder != out[j].SortOrder {
			return out[i].SortOrder < out[j].SortOrder
		}
		return out[i].Name < out[j].Name
	})
	return out
}

func (s *Store) SetCredit(c Credit) {
	s.mu.Lock()
	s.credits[c.ID] = c
	s.mu.Unlock()
}

func (s *Store) RemoveCredit(id string) {
	s.mu.Lock()
	delete(s.credits, id)
	s.mu.Unlock()
}

func (s *Store) PurgeCredits() {
	s.mu.Lock()
	s.credits = map[string]Credit{}
	s.mu.Unlock()
}

// --- showcase (display-only: projects, e-sports teams, standings) ---

// Projects returns all projects sorted by sort_order then name.
func (s *Store) Projects() []Project {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Project, 0, len(s.projects))
	for _, p := range s.projects {
		out = append(out, p)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].SortOrder != out[j].SortOrder {
			return out[i].SortOrder < out[j].SortOrder
		}
		return out[i].Name < out[j].Name
	})
	return out
}

func (s *Store) Project(id string) (Project, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	p, ok := s.projects[id]
	return p, ok
}

func (s *Store) SetProject(p Project) {
	s.mu.Lock()
	s.projects[p.ID] = p
	s.mu.Unlock()
}

func (s *Store) RemoveProject(id string) {
	s.mu.Lock()
	delete(s.projects, id)
	s.mu.Unlock()
}

// EsportsTeams returns all e-sports teams sorted by sort_order then name.
func (s *Store) EsportsTeams() []EsportsTeam {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]EsportsTeam, 0, len(s.esportsTeams))
	for _, t := range s.esportsTeams {
		out = append(out, t)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].SortOrder != out[j].SortOrder {
			return out[i].SortOrder < out[j].SortOrder
		}
		return out[i].Name < out[j].Name
	})
	return out
}

func (s *Store) EsportsTeam(id string) (EsportsTeam, bool) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	t, ok := s.esportsTeams[id]
	return t, ok
}

func (s *Store) SetEsportsTeam(t EsportsTeam) {
	s.mu.Lock()
	s.esportsTeams[t.ID] = t
	s.mu.Unlock()
}

func (s *Store) RemoveEsportsTeam(id string) {
	s.mu.Lock()
	delete(s.esportsTeams, id)
	s.mu.Unlock()
}

// Standings returns bracket standings sorted by sort_order then rank.
func (s *Store) Standings() []Standing {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]Standing, 0, len(s.standings))
	for _, st := range s.standings {
		out = append(out, st)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].SortOrder != out[j].SortOrder {
			return out[i].SortOrder < out[j].SortOrder
		}
		if out[i].Rank != out[j].Rank {
			return out[i].Rank < out[j].Rank
		}
		return out[i].Team < out[j].Team
	})
	return out
}

func (s *Store) SetStanding(st Standing) {
	s.mu.Lock()
	s.standings[st.ID] = st
	s.mu.Unlock()
}

func (s *Store) RemoveStanding(id string) {
	s.mu.Lock()
	delete(s.standings, id)
	s.mu.Unlock()
}

// Brackets returns all bracket matchup rows sorted by game, league, round, slot.
func (s *Store) Brackets() []EsportsBracket {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := make([]EsportsBracket, 0, len(s.brackets))
	for _, b := range s.brackets {
		out = append(out, b)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Game != out[j].Game {
			return out[i].Game < out[j].Game
		}
		if out[i].League != out[j].League {
			return out[i].League < out[j].League
		}
		if out[i].Side != out[j].Side {
			return out[i].Side < out[j].Side
		}
		if out[i].Round != out[j].Round {
			return out[i].Round < out[j].Round
		}
		return out[i].Slot < out[j].Slot
	})
	return out
}

func (s *Store) SetBracket(b EsportsBracket) {
	s.mu.Lock()
	s.brackets[b.ID] = b
	s.mu.Unlock()
}

func (s *Store) RemoveBracket(id string) {
	s.mu.Lock()
	delete(s.brackets, id)
	s.mu.Unlock()
}

// Purge helpers empty an in-memory collection after the DB rows are deleted.
func (s *Store) PurgeCandidates() {
	s.mu.Lock()
	s.candidates = map[Category]map[string]Candidate{}
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

func (s *Store) PurgeCandidatesInCategory(cat Category) {
	s.mu.Lock()
	delete(s.candidates, cat)
	s.rebuildTargetsLocked()
	s.mu.Unlock()
}

func (s *Store) PurgePerformances() {
	s.mu.Lock()
	s.performances = map[string]Performance{}
	s.mu.Unlock()
}

func (s *Store) PurgeProjects() {
	s.mu.Lock()
	s.projects = map[string]Project{}
	s.mu.Unlock()
}

func (s *Store) PurgeEsportsTeams() {
	s.mu.Lock()
	s.esportsTeams = map[string]EsportsTeam{}
	s.mu.Unlock()
}

func (s *Store) PurgeEsportsTeamsInGame(game string) {
	s.mu.Lock()
	for id, t := range s.esportsTeams {
		if t.Game == game {
			delete(s.esportsTeams, id)
		}
	}
	s.mu.Unlock()
}

func (s *Store) PurgeStandings() {
	s.mu.Lock()
	s.standings = map[string]Standing{}
	s.mu.Unlock()
}

func (s *Store) PurgeBrackets() {
	s.mu.Lock()
	s.brackets = map[string]EsportsBracket{}
	s.mu.Unlock()
}

// --- flush ---

// DrainDirty returns the vote rows for all dirty keys and clears the dirty set.
// Called inside the flusher after building the transaction.
func (s *Store) DrainDirty() []VoteRow {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.dirty) == 0 {
		return nil
	}
	rows := make([]VoteRow, 0, len(s.dirty))
	for k := range s.dirty {
		tid := s.choices[k.VoterHash][k.Category]
		rows = append(rows, VoteRow{VoterHash: k.VoterHash, Category: k.Category, TargetID: tid})
	}
	s.dirty = map[dirtyKey]struct{}{}
	return rows
}

// DirtyCount reports how many (voter,category) changes are pending a flush.
func (s *Store) DirtyCount() int {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return len(s.dirty)
}

func (s *Store) Requeue(rows []VoteRow) {
	s.mu.Lock()
	for _, r := range rows {
		s.dirty[dirtyKey{r.VoterHash, r.Category}] = struct{}{}
	}
	s.mu.Unlock()
}

func RandomToken() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
