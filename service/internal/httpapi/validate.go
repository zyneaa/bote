package httpapi

import (
	"errors"
	"strings"
	"unicode/utf8"
)

var (
	errEmpty    = errors.New("field is required")
	errTooLong  = errors.New("field too long")
	errBadChars = errors.New("invalid characters")
	errTooShort = errors.New("too short")
)

// validateText trims, checks non-empty, length bounds, and rejects control chars.
func validateText(s string, label string, max int) (string, error) {
	s = strings.TrimSpace(s)
	if s == "" {
		return "", errors.New(label + ": " + errEmpty.Error())
	}
	if utf8.RuneCountInString(s) > max {
		return "", errors.New(label + ": " + errTooLong.Error())
	}
	for _, r := range s {
		if r < 0x20 || r == 0x7f {
			return "", errors.New(label + ": " + errBadChars.Error())
		}
	}
	return s, nil
}

// validStudentID: 1..32 chars, alnum/dash.
func validStudentID(s string) (string, error) {
	s, err := validateText(s, "student_id", 32)
	if err != nil {
		return "", err
	}
	for _, r := range s {
		if !(r >= '0' && r <= '9') && !(r >= 'A' && r <= 'Z') && !(r >= 'a' && r <= 'z') && r != '-' && r != '_' {
			return "", errors.New("student_id: " + errBadChars.Error())
		}
	}
	return s, nil
}

// validNRC: only the serial number part of the NRC is kept (the digits after the
// "(N)" type marker). A bare number is accepted as-is. Bounded to 3..40 digits.
func validNRC(s string) (string, error) {
	s, err := validateText(s, "nrc", 40)
	if err != nil {
		return "", err
	}
	if i := strings.LastIndexByte(s, ')'); i >= 0 {
		s = s[i+1:]
	}
	var b strings.Builder
	for _, r := range s {
		if r >= '0' && r <= '9' {
			b.WriteRune(r)
		}
	}
	s = b.String()
	if utf8.RuneCountInString(s) < 3 {
		return "", errors.New("nrc: " + errTooShort.Error())
	}
	return s, nil
}

func validUsername(s string) (string, error) {
	s, err := validateText(s, "username", 64)
	if err != nil {
		return "", err
	}
	for _, r := range s {
		if r <= ' ' {
			return "", errors.New("username: " + errBadChars.Error())
		}
	}
	return s, nil
}
