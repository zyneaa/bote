package eventlog

import "testing"

func TestAddDrainSubscribe(t *testing.T) {
	l := New()
	ch, unsub := l.Subscribe()
	defer unsub()

	l.Add(Event{Kind: KindVote, Message: "KING → A"})

	select {
	case e := <-ch:
		if e.Message != "KING → A" {
			t.Fatalf("subscriber got %q", e.Message)
		}
	default:
		t.Fatal("subscriber received nothing")
	}

	if got := l.Recent(); len(got) != 1 {
		t.Fatalf("recent len %d", len(got))
	}
	drained := l.Drain()
	if len(drained) != 1 {
		t.Fatalf("drained %d", len(drained))
	}
	if second := l.Drain(); second != nil {
		t.Fatalf("second drain should be nil, got %d", len(second))
	}
	l.Requeue(drained)
	if got := len(l.Drain()); got != 1 {
		t.Fatalf("requeue failed: %d", got)
	}
}
