package httpapi

import (
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"

	"voting/service/internal/store"
)

/* ---------------- event credits (display-only) ---------------- */

type creditReq struct {
	Name      *string `json:"name"`
	Semester  *string `json:"semester"`
	JobTitle  *string `json:"job_title"`
	SortOrder *int    `json:"sort_order"`
}

func (a *API) adminCreateCredit(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req creditReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	name, err := validateText(deref(req.Name), "name", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	semester := strings.TrimSpace(deref(req.Semester))
	if len(semester) > 120 {
		writeErr(w, 400, "semester: field too long")
		return
	}
	jobTitle := strings.TrimSpace(deref(req.JobTitle))
	if len(jobTitle) > 120 {
		writeErr(w, 400, "job_title: field too long")
		return
	}
	sort := 0
	if req.SortOrder != nil {
		sort = *req.SortOrder
	}

	var c store.Credit
	err = a.Pool.QueryRow(r.Context(),
		`INSERT INTO credits (name, semester, job_title, sort_order) VALUES ($1,$2,$3,$4)
		 RETURNING id, name, semester, job_title, sort_order, created_at`,
		name, semester, jobTitle, sort).Scan(&c.ID, &c.Name, &c.Semester, &c.JobTitle, &c.SortOrder, &c.CreatedAt)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetCredit(c)
	a.logAdmin(usernameOf(r, a), "added credit: "+c.Name)
	writeJSON(w, 201, c)
}

func (a *API) adminUpdateCredit(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req creditReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var c store.Credit
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE credits SET
		   name = COALESCE(NULLIF($2,''), name),
		   semester = COALESCE($3, semester),
		   job_title = COALESCE($4, job_title),
		   sort_order = COALESCE($5, sort_order)
		 WHERE id=$1
		 RETURNING id, name, semester, job_title, sort_order, created_at`,
		id, strings.TrimSpace(deref(req.Name)), textPtr(req.Semester), textPtr(req.JobTitle), req.SortOrder).
		Scan(&c.ID, &c.Name, &c.Semester, &c.JobTitle, &c.SortOrder, &c.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetCredit(c)
	a.logAdmin(usernameOf(r, a), "updated credit: "+c.Name)
	writeJSON(w, 200, c)
}

func (a *API) adminDeleteCredit(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM credits WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveCredit(id)
	a.logAdmin(usernameOf(r, a), "deleted credit "+id)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}
