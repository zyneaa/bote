package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/jackc/pgx/v5"

	"voting/service/internal/imageutil"
	"voting/service/internal/store"
)

type candReq struct {
	Category  string `json:"category"`
	Name      string `json:"name"`
	Song      string `json:"song"`
	Photo     string `json:"photo"`
	Active    *bool  `json:"active"`
	SortOrder *int   `json:"sort_order"`
}

func validCategory(s string) (store.Category, error) {
	c := store.Category(strings.ToUpper(strings.TrimSpace(s)))
	for _, r := range store.Roles {
		if r == c {
			return c, nil
		}
	}
	return "", errors.New("invalid category")
}

func (a *API) adminCreateCandidate(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	var req candReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	cat, err := validCategory(req.Category)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	name, err := validateText(req.Name, "name", 120)
	if err != nil {
		writeErr(w, 400, err.Error())
		return
	}
	// `song` is only meaningful for SINGER entries; store trimmed (may be empty).
	song := strings.TrimSpace(req.Song)
	if len([]rune(song)) > 120 {
		writeErr(w, 400, "song too long")
		return
	}
	c := store.Candidate{Category: cat, Name: name, Song: song, Photo: req.Photo, Active: true}
	if req.Active != nil {
		c.Active = *req.Active
	}
	if req.SortOrder != nil {
		c.SortOrder = *req.SortOrder
	}
	err = a.Pool.QueryRow(r.Context(),
		`INSERT INTO candidates (category, name, song, photo, active, sort_order) VALUES ($1,$2,$3,$4,$5,$6)
		 RETURNING id, created_at`,
		string(c.Category), c.Name, c.Song, c.Photo, c.Active, c.SortOrder).Scan(&c.ID, &c.CreatedAt)
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetCandidate(c)
	writeJSON(w, 201, c)
}

func (a *API) adminUpdateCandidate(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	var req candReq
	if err := decode(r, &req); err != nil {
		writeErr(w, 400, "bad request")
		return
	}
	var c store.Candidate
	err := a.Pool.QueryRow(r.Context(),
		`UPDATE candidates SET
		   name = COALESCE(NULLIF($2,''), name),
		   song = COALESCE(NULLIF($6,''), song),
		   photo = COALESCE(NULLIF($3,''), photo),
		   active = COALESCE($4, active),
		   sort_order = COALESCE($5, sort_order)
		 WHERE id=$1
		 RETURNING id, category, name, song, photo, active, sort_order, created_at`,
		id, strings.TrimSpace(req.Name), req.Photo, req.Active, req.SortOrder, strings.TrimSpace(req.Song)).
		Scan(&c.ID, &c.Category, &c.Name, &c.Song, &c.Photo, &c.Active, &c.SortOrder, &c.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		writeErr(w, 404, "not found")
		return
	}
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.SetCandidate(c)
	writeJSON(w, 200, c)
}

func (a *API) adminDeleteCandidate(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	id := r.PathValue("id")
	cat := store.Category(strings.ToUpper(r.URL.Query().Get("category")))
	tx, err := a.Pool.Begin(r.Context())
	if err != nil {
		writeErr(w, 500, "db error")
		return
	}
	defer tx.Rollback(r.Context())
	if _, err := tx.Exec(r.Context(), `DELETE FROM votes WHERE target_id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM tallies WHERE target_id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if _, err := tx.Exec(r.Context(), `DELETE FROM candidates WHERE id=$1`, id); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	if err := tx.Commit(r.Context()); err != nil {
		writeErr(w, 500, "db error")
		return
	}
	a.Store.RemoveCandidate(cat, id)
	if err := a.Store.LoadAll(r.Context(), a.Pool); err != nil {
		writeErr(w, 500, "cache refresh failed")
		return
	}
	writeJSON(w, 200, map[string]string{"status": "deleted"})
}

// adminUpload accepts a multipart image and returns {photo: "/uploads/<file>"}.
func (a *API) adminUpload(w http.ResponseWriter, r *http.Request) {
	if _, ok := a.requireKind(w, r, KindAdmin); !ok {
		return
	}
	r.Body = http.MaxBytesReader(w, r.Body, 100<<20) // 100 MB cap
	if err := r.ParseMultipartForm(100 << 20); err != nil {
		writeErr(w, 400, "file too large or malformed")
		return
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		writeErr(w, 400, "file required")
		return
	}
	defer file.Close()

	// Sniff content type to reject non-images.
	head := make([]byte, 512)
	n, _ := io.ReadFull(file, head)
	head = head[:n]
	ct := http.DetectContentType(head)
	if !strings.HasPrefix(ct, "image/") {
		writeErr(w, 400, "not an image")
		return
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		writeErr(w, 500, "read error")
		return
	}

	// Decode, downscale and re-encode as lossy WebP so clients never fetch
	// uncompressed originals.
	webpBytes, err := imageutil.Process(file)
	if err != nil {
		writeErr(w, 400, "could not process image")
		return
	}

	if err := os.MkdirAll(a.Cfg.UploadDir, 0o755); err != nil {
		writeErr(w, 500, "storage error")
		return
	}
	var b [16]byte
	_, _ = rand.Read(b[:])
	fname := hex.EncodeToString(b[:]) + ".webp"
	dst := filepath.Join(a.Cfg.UploadDir, fname)
	if err := os.WriteFile(dst, webpBytes, 0o644); err != nil {
		writeErr(w, 500, "storage error")
		return
	}
	writeJSON(w, 201, map[string]string{"photo": fmt.Sprintf("/uploads/%s", fname)})
}
