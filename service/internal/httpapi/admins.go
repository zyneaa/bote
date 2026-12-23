package httpapi

import (
	"errors"
	"net/http"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

/* ---------------- admin user management ---------------- */

type adminUser struct {
	Username  string `json:"username"`
	CreatedAt string `json:"created_at"`
	UpdatedAt string `json:"updated_at"`
}

type adminUserReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

// adminListAdmins returns every admin account (no password material).
func (a *API) adminListAdmins(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	rows, err := a.Pool.Query(r.Context(),
		`SELECT username, created_at::text, updated_at::text FROM admins ORDER BY username`)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer rows.Close()
	out := []adminUser{}
	for rows.Next() {
		var u adminUser
		if err := rows.Scan(&u.Username, &u.CreatedAt, &u.UpdatedAt); err != nil {
			writeErr(w, 500, "db error")
			return
		}
		out = append(out, u)
	}
	writeJSON(w, 200, map[string]any{"items": out})
}

// adminCreateAdmin adds a new admin account (or resets the password if it
// already exists).
func (a *API) adminCreateAdmin(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req adminUserReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	username, err := validUsername(req.Username)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	// Keep usernames lowercase so login is case-insensitive-safe on mobile.
	username = strings.ToLower(username)
	if err := validPassword(req.Password); err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		writeErr(w, 500, "hash error")
		return
	}
	_, err = a.Pool.Exec(r.Context(),
		`INSERT INTO admins (username, password_hash) VALUES ($1,$2)
		 ON CONFLICT (username) DO UPDATE SET password_hash=EXCLUDED.password_hash, updated_at=now()`,
		username, string(hash))
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.logAdmin(usernameOf(r, a), "created/reset admin: "+username)
	writeJSON(w, 201, map[string]string{"username": username})
}

// adminUpdateAdmin changes an admin's password.
func (a *API) adminUpdateAdmin(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	username := r.PathValue("username")
	u, err := validUsername(username)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	u = strings.ToLower(u)
	var req adminUserReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	if err := validPassword(req.Password); err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		writeErr(w, 500, "hash error")
		return
	}
	ct, err := a.Pool.Exec(r.Context(),
		`UPDATE admins SET password_hash=$2, updated_at=now() WHERE username=$1`, u, string(hash))
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if ct.RowsAffected() == 0 {
		writeErr(w, 404, "not found")
		return
	}
	a.logAdmin(usernameOf(r, a), "updated admin password: "+u)
	writeJSON(w, 200, map[string]string{"username": u})
}

func (a *API) adminDeleteAdmin(w http.ResponseWriter, r *http.Request) {
	self, ok := a.requireKind(w, r, KindAdmin)
	if !ok {
		return
	}
	username := r.PathValue("username")
	u, err := validUsername(username)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	u = strings.ToLower(u)
	if u == self.Sub {
		writeErr(w, 400, "cannot delete the account you are signed in with")
		return
	}
	var count int64
	if err := a.Pool.QueryRow(r.Context(), `SELECT COUNT(*) FROM admins`).Scan(&count); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if count <= 1 {
		writeErr(w, 400, "cannot delete the last admin account")
		return
	}
	if _, err := a.Pool.Exec(r.Context(), `DELETE FROM admins WHERE username=$1`, u); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.logAdmin(self.Sub, "deleted admin: "+u)
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

// validPassword enforces a minimum length and a byte cap.
func validPassword(s string) error {
	if len(s) < 8 {
		return errors.New("password must be at least 8 characters")
	}
	if len(s) > 1024 {
		return errors.New("password too long")
	}
	if strings.TrimSpace(s) == "" {
		return errors.New("password is required")
	}
	return nil
}
