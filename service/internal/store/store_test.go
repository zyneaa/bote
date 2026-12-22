package store

import "testing"

func TestVoteFlow(t *testing.T) {
	s := New([]byte("pepper"))
	// Seed voter + perf directly (bypass DB).
	h := s.HashVoter("6876", "9/Pa Ka Kha(N)062526")
	// Hash ignores whitespace/case differences.
	if h != s.HashVoter(" 6876 ", "9/Pa Ka Kha(N)062526") {
		t.Fatal("hash should normalize id whitespace")
	}
	s.voters[h] = "6876"
	s.performances["p1"] = Performance{ID: "p1", Name: "Dance", Active: true}
	s.performances["p2"] = Performance{ID: "p2", Name: "Song", Active: true}
	s.rebuildTargetsLocked()

	// First vote
	changed, err := s.CastVote(h, PerformanceCat, "p1")
	if !changed || err != nil {
		t.Fatalf("first vote: changed=%v err=%v", changed, err)
	}
	// Same target = no-op
	changed, _ = s.CastVote(h, PerformanceCat, "p1")
	if changed {
		t.Fatal("repeat vote should be no-op")
	}
	// Unknown target rejected
	if _, err := s.CastVote(h, PerformanceCat, "nope"); err != ErrBadTarget {
		t.Fatalf("want ErrBadTarget got %v", err)
	}
	// Disable changes -> change rejected, and new votes blocked (voting closed)
	s.SetAllowChanges(false)
	if _, err := s.CastVote(h, PerformanceCat, "p2"); err != ErrChangesDisabled {
		t.Fatalf("want ErrChangesDisabled got %v", err)
	}
	s.SetAllowChanges(true)

	// Candidate vote (roles now use real candidates)
	s.candidates[King] = map[string]Candidate{"k1": {ID: "k1", Category: King, Name: "A", Active: true}}
	s.rebuildTargetsLocked()
	// Voting closed -> any new vote blocked
	s.SetAllowChanges(false)
	if _, err := s.CastVote(h, Queen, "x"); err == nil {
		t.Fatal("expected closed/unknown to fail")
	}
	s.SetAllowChanges(true)
	if _, err := s.CastVote(h, King, "k1"); err != nil {
		t.Fatalf("candidate vote: %v", err)
	}
	// New voter, voting closed -> ErrVotingClosed
	h2 := s.HashVoter("9999", "1/X")
	s.voters[h2] = "9999"
	s.SetAllowChanges(false)
	if _, err := s.CastVote(h2, King, "k1"); err != ErrVotingClosed {
		t.Fatalf("want ErrVotingClosed got %v", err)
	}
	s.SetAllowChanges(true)
	// Inactive candidate rejected
	s.candidates[King]["k2"] = Candidate{ID: "k2", Category: King, Name: "B", Active: false}
	s.rebuildTargetsLocked()
	if _, err := s.CastVote(h, King, "k2"); err != ErrBadTarget {
		t.Fatalf("inactive candidate should be ErrBadTarget, got %v", err)
	}

	// Dirty only tracks changed keys (perf p1 + king k1)
	rows := s.DrainDirty()
	if len(rows) != 2 || rows[0].VoterHash != h {
		t.Fatalf("dirty rows: %+v", rows)
	}
	if len(s.DrainDirty()) != 0 {
		t.Fatal("drain should clear dirty set")
	}
}

func TestNRCAndIDNormalisation(t *testing.T) {
	s := New([]byte("pepper"))
	variants := []string{
		"9/Pa Ka Kha(N)062526",
		"9/pakakha(n)062526",
		"9/PAKAKHA(N)062526",
		"  9/ PA KA KHA(N)062526 ",
		"9/pa\tka  kha (N) 062526",
	}
	want := s.HashVoter("6876", variants[0])
	for _, v := range variants {
		if got := s.HashVoter("6876", v); got != want {
			t.Fatalf("NRC %q hashed differently", v)
		}
	}
	// Student ID: whitespace-insensitive, case-insensitive.
	if s.HashVoter(" 6876 ", variants[0]) != want {
		t.Fatal("id whitespace should not matter")
	}
	// Different NRC must not match.
	if s.HashVoter("6876", "9/Pa Ka Kha(N)999999") == want {
		t.Fatal("different NRC must not match")
	}
	// Only the serial after "(N)" counts: the state/township prefix is ignored.
	if s.HashVoter("6876", "12/Ka Ma Ya(N)062526") != want {
		t.Fatal("NRC state/township prefix should be ignored")
	}
	// A bare serial number matches the full NRC with the same serial.
	if s.HashVoter("6876", "062526") != want {
		t.Fatal("bare NRC serial should match full NRC")
	}
}
