package store

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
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
	PerformanceCat Category = "PERFORMANCE"
)

var Roles = []Category{King, Queen, Prince, Princess}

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
	Photo     string    `json:"photo"`
	Active    bool      `json:"active"`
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
	// Collapse all whitespace, uppercase. Keep punctuation since it is structural.
	return strings.ToUpper(strings.Join(strings.Fields(s), ""))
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
	crows, err := pool.Query(ctx, `SELECT id, category, name, photo, active, sort_order, created_at FROM candidates`)
	if err != nil {
		return err
	}
	for crows.Next() {
		var c Candidate
		if err := crows.Scan(&c.ID, &c.Category, &c.Name, &c.Photo, &c.Active, &c.SortOrder, &c.CreatedAt); err != nil {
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

	s.mu.Lock()
	defer s.mu.Unlock()
	s.voters = voters
	s.performances = perfs
	s.candidates = cands
	s.choices = choices
	s.tallies = tallies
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
