package httpapi

import "testing"

func TestLimiter(t *testing.T) {
	l := newLimiter(1, 3) // 1 tok/sec, burst 3
	ok := 0
	for i := 0; i < 5; i++ {
		if l.allow("a") {
			ok++
		}
	}
	if ok != 3 {
		t.Fatalf("want 3 allowed in burst, got %d", ok)
	}
	// different key is independent
	if !l.allow("b") {
		t.Fatal("separate key should have its own bucket")
	}
}
