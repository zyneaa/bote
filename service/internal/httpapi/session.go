package httpapi

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
)

// Sessions are stateless signed tokens: base64(payload) + "." + base64(hmac).
type SessionKind string

const (
	KindVoter SessionKind = "voter"
	KindAdmin SessionKind = "admin"
)

type Session struct {
	Kind SessionKind `json:"k"`
	Sub  string      `json:"s"` // voter_hash or admin username
	Exp  int64       `json:"e"`
}

var errBadSession = errors.New("bad session")

func sign(secret []byte, payload []byte) string {
	mac := hmac.New(sha256.New, secret)
	mac.Write(payload)
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func issueToken(secret []byte, s Session) string {
	b, _ := json.Marshal(s)
	p := base64.RawURLEncoding.EncodeToString(b)
	return p + "." + sign(secret, []byte(p))
}

func parseToken(secret []byte, token string) (Session, error) {
	var s Session
	parts := strings.Split(token, ".")
	if len(parts) != 2 {
		return s, errBadSession
	}
	if !hmac.Equal([]byte(parts[1]), []byte(sign(secret, []byte(parts[0])))) {
		return s, errBadSession
	}
	b, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return s, errBadSession
	}
	if err := json.Unmarshal(b, &s); err != nil {
		return s, errBadSession
	}
	if s.Exp < time.Now().Unix() {
		return s, errBadSession
	}
	return s, nil
}

func (a *API) newToken(kind SessionKind, sub string, ttl time.Duration) string {
	return issueToken(a.secret, Session{Kind: kind, Sub: sub, Exp: time.Now().Add(ttl).Unix()})
}

// requireKind returns the session or writes 401.
func (a *API) requireKind(w http.ResponseWriter, r *http.Request, kind SessionKind) (Session, bool) {
	tok := bearerOrCookie(r)
	s, err := parseToken(a.secret, tok)
	if err != nil || s.Kind != kind {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return s, false
	}
	return s, true
}

func bearerOrCookie(r *http.Request) string {
	if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Bearer ") {
		return strings.TrimPrefix(h, "Bearer ")
	}
	if c, err := r.Cookie("session"); err == nil {
		return c.Value
	}
	return ""
}
