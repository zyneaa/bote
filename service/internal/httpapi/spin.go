package httpapi

import (
	"crypto/rand"
	"math/big"
	"net/http"
)

/* ---------------- lucky spin ---------------- */

type setOddsReq struct {
	Odds *int `json:"odds"`
}

// adminSetOdds sets a voter's win weight (0-100). 0 means they never win.
func (a *API) adminSetOdds(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req setOddsReq
	if err := decode(r, &req); err != nil || req.Odds == nil {
		writeErr(w, 400, "bad request")
		return
	}
	odds := clampInt(*req.Odds, 0, 100)
	ct, err := a.Pool.Exec(r.Context(),
		`UPDATE students SET odds=$2 WHERE student_id=$1`, id, odds)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if ct.RowsAffected() == 0 {
		writeErr(w, 404, "not found")
		return
	}
	a.logAdmin(usernameOf(r, a), "set spin odds "+id+" to "+itoa(odds)+"%")
	writeJSON(w, 200, map[string]any{"student_id": id, "odds": odds})
}

type spinWinner struct {
	StudentID string `json:"student_id"`
	Name      string `json:"name"`
	Odds      int    `json:"odds"`
}

// adminSpinResponse carries the winner plus the full pool so the client can
// animate a flip through every name before landing on the winner.
type adminSpinResponse struct {
	Winner spinWinner   `json:"winner"`
	Pool   []spinWinner `json:"pool"`
}

// adminSpin picks one winner across all voters weighted by their odds. Voters
// with odds<=0 are never selected. If nobody has odds>0 it returns 400.
func (a *API) adminSpin(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	rows, err := a.Pool.Query(r.Context(),
		`SELECT student_id, name, odds FROM students ORDER BY student_id`)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()

	pool := []spinWinner{}
	var total int64
	for rows.Next() {
		var p spinWinner
		if err := rows.Scan(&p.StudentID, &p.Name, &p.Odds); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		pool = append(pool, p)
		if p.Odds > 0 {
			total += int64(p.Odds)
		}
	}
	if err := rows.Err(); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if total <= 0 {
		writeErr(w, 400, "no voters have a chance set")
		return
	}

	// A 100% voter is an absolute winner: pick among them, no randomness in who.
	var guaranteed []spinWinner
	for _, p := range pool {
		if p.Odds >= 100 {
			guaranteed = append(guaranteed, p)
		}
	}

	var winner spinWinner
	if len(guaranteed) > 0 {
		if len(guaranteed) == 1 {
			winner = guaranteed[0]
		} else {
			idx, err := rand.Int(rand.Reader, big.NewInt(int64(len(guaranteed))))
			if err != nil {
				writeErr(w, 500, "rand error")
				return
			}
			winner = guaranteed[idx.Int64()]
		}
	} else {
		// Weighted pick: roll in [0, total) and walk the cumulative odds.
		roll, err := rand.Int(rand.Reader, big.NewInt(total))
		if err != nil {
			writeErr(w, 500, "rand error")
			return
		}
		var acc int64
		for _, p := range pool {
			if p.Odds <= 0 {
				continue
			}
			acc += int64(p.Odds)
			if roll.Int64() < acc {
				winner = p
				break
			}
		}
	}

	// Every spin consumes the odds: reset all voters back to an equal 1%.
	if _, err := a.Pool.Exec(r.Context(), `UPDATE students SET odds = 1`); err != nil {
		writeErr(w, 500, "db error")
		return
	}

	a.logAdmin(usernameOf(r, a), "spun the wheel · winner "+winner.StudentID+" "+winner.Name)
	writeJSON(w, 200, adminSpinResponse{Winner: winner, Pool: pool})
}

// itoa is a tiny helper so this file needs no strconv import.
func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	var b [20]byte
	i := len(b)
	for n > 0 {
		i--
		b[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		b[i] = '-'
	}
	return string(b[i:])
}
