package httpapi

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"voting/service/internal/eventlog"
	"voting/service/internal/store"
)

type scanReq struct {
	Raw       string `json:"raw"`        // scanned card: "id;name;nrc"
	StudentID string `json:"student_id"` // manual entry (name optional, not required)
	NRC       string `json:"nrc"`
}

// scan accepts a scanned card (`raw`) or manual `student_id` + `nrc`, verifies the
// voter against the in-memory set, and issues a voter session.
// The middle name field of the card is ignored; only id + NRC are matched.
func (a *API) scan(w http.ResponseWriter, r *http.Request) {
	var req scanReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}

	var rawID, rawNRC string
	if strings.TrimSpace(req.Raw) != "" {
		parts := strings.Split(req.Raw, ";")
		switch len(parts) {
		case 2:
			// QR ticket form: "id;nrc"
			rawID, rawNRC = parts[0], parts[1]
		default:
			if len(parts) < 3 {
				writeErr(w, 400, "invalid card format, expected id;nrc or id;name;nrc")
				return
			}
			// Printed card form: "id;name;nrc"
			rawID, rawNRC = parts[0], parts[2]
		}
	} else {
		rawID, rawNRC = req.StudentID, req.NRC
	}

	id, err := validStudentID(rawID)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	nrc, err := validNRC(rawNRC)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}

	hash := a.Store.HashVoter(id, nrc)
	if !a.Store.IsVoter(hash) {
		writeErr(w, http.StatusUnauthorized, "student not found")
		return
	}

	tok := a.newToken(KindVoter, hash, 2*time.Hour)
	writeJSON(w, 200, map[string]any{
		"token":   tok,
		"id":      id,
		"choices": a.Store.Choices(hash),
	})
}

func (a *API) me(w http.ResponseWriter, r *http.Request) {
	s, ok := a.requireKind(w, r, KindVoter)
	if !ok {
		return
	}
	if !a.Store.IsVoter(s.Sub) {
		writeErr(w, http.StatusUnauthorized, "student no longer valid")
		return
	}
	writeJSON(w, 200, map[string]any{"choices": a.Store.Choices(s.Sub)})
}

type voteReq struct {
	Category string `json:"category"`
	TargetID string `json:"target_id"`
}

func (a *API) vote(w http.ResponseWriter, r *http.Request) {
	s, ok := a.requireKind(w, r, KindVoter)
	if !ok {
		return
	}
	var req voteReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	cat := store.Category(strings.ToUpper(strings.TrimSpace(req.Category)))
	target := strings.TrimSpace(req.TargetID)
	if len(target) > 128 {
		writeErr(w, 400, "invalid target_id")
		return
	}
	// Snapshot the previous choice so the log can say "changed".
	prev := a.Store.Choices(s.Sub)[cat]
	changed, err := a.Store.CastVote(s.Sub, cat, target)
	if err != nil {
		code := http.StatusBadRequest
		switch {
		case errors.Is(err, store.ErrChangesDisabled), errors.Is(err, store.ErrVotingClosed):
			code = http.StatusForbidden
		case errors.Is(err, store.ErrNoVoter):
			code = http.StatusUnauthorized
		}
		a.logVote(eventlog.KindReject, s.Sub, "rejected: "+err.Error(), cat, target)
		writeErr(w, code, err.Error())
		return
	}
	switch {
	case !changed:
		a.logVote(eventlog.KindNoOp, s.Sub, "no-op", cat, target)
	case prev != "":
		a.logVote(eventlog.KindChange, s.Sub, "changed from "+a.targetName(cat, prev), cat, target)
	default:
		a.logVote(eventlog.KindVote, s.Sub, "voted", cat, target)
	}
	writeJSON(w, 200, map[string]any{
		"changed": changed,
		"choices": a.Store.Choices(s.Sub),
	})
}

// targetName resolves a candidate/performance id to a readable name from cache.
func (a *API) targetName(cat store.Category, id string) string {
	_, perfs, cands := a.Store.State()
	if cat == store.PerformanceCat {
		for _, p := range perfs {
			if p.ID == id {
				return p.Name
			}
		}
		return id
	}
	for _, c := range cands {
		if c.ID == id && c.Category == cat {
			return c.Name
		}
	}
	return id
}

// logVote records a voting event (non-blocking; persisted on next flush).
func (a *API) logVote(kind eventlog.Kind, hash, verb string, cat store.Category, target string) {
	if a.Logs == nil {
		return
	}
	name := a.targetName(cat, target)
	msg := string(cat) + " → " + name + " · " + verb
	a.Logs.Add(eventlog.Event{
		Kind:      kind,
		Message:   msg,
		Category:  string(cat),
		TargetID:  target,
		VoterHash: hash,
		Actor:     "student",
	})
}
