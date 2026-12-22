// Package eventlog buffers admin-visible events in memory, streams them to
// WebSocket subscribers in realtime, and hands a batch to the flusher so they
// are persisted alongside votes once per interval.
package eventlog

import (
	"encoding/json"
	"sync"
	"time"
)

type Kind string

const (
	KindVote   Kind = "vote"
	KindChange Kind = "change"
	KindNoOp   Kind = "noop"
	KindReject Kind = "reject"
	KindFlush  Kind = "flush"
	KindAdmin  Kind = "admin"
	KindVoter  Kind = "voter"
)

type Event struct {
	ID        int64     `json:"id,omitempty"`
	At        time.Time `json:"at"`
	Kind      Kind      `json:"kind"`
	Message   string    `json:"message"`
	Category  string    `json:"category,omitempty"`
	TargetID  string    `json:"target_id,omitempty"`
	VoterHash string    `json:"voter_hash,omitempty"`
	Actor     string    `json:"actor,omitempty"`
}

type Log struct {
	mu      sync.Mutex
	recent  []Event // ring of last N for late-joining subscribers
	pending []Event // not yet written to DB
	subs    map[int64]chan Event
	nextID  int64
}

const recentLimit = 200

func New() *Log {
	return &Log{subs: map[int64]chan Event{}}
}

// Add records an event: streams it to subscribers and queues it for the DB.
func (l *Log) Add(e Event) {
	if e.At.IsZero() {
		e.At = time.Now().UTC()
	}
	l.mu.Lock()
	l.recent = append(l.recent, e)
	if len(l.recent) > recentLimit {
		l.recent = l.recent[len(l.recent)-recentLimit:]
	}
	l.pending = append(l.pending, e)
	subs := make([]chan Event, 0, len(l.subs))
	for _, ch := range l.subs {
		subs = append(subs, ch)
	}
	l.mu.Unlock()

	for _, ch := range subs {
		select {
		case ch <- e:
		default: // slow consumer: drop rather than block voting
		}
	}
}

// Recent returns a snapshot of buffered events (for a new subscriber).
func (l *Log) Recent() []Event {
	l.mu.Lock()
	defer l.mu.Unlock()
	out := make([]Event, len(l.recent))
	copy(out, l.recent)
	return out
}

// Subscribe returns a channel of live events plus an unsubscribe func.
func (l *Log) Subscribe() (<-chan Event, func()) {
	ch := make(chan Event, 64)
	l.mu.Lock()
	id := l.nextID
	l.nextID++
	l.subs[id] = ch
	l.mu.Unlock()
	return ch, func() {
		l.mu.Lock()
		if c, ok := l.subs[id]; ok {
			delete(l.subs, id)
			close(c)
		}
		l.mu.Unlock()
	}
}

// Drain returns and clears the pending (unpersisted) batch.
func (l *Log) Drain() []Event {
	l.mu.Lock()
	defer l.mu.Unlock()
	if len(l.pending) == 0 {
		return nil
	}
	out := l.pending
	l.pending = nil
	return out
}

// Requeue puts events back after a failed DB write.
func (l *Log) Requeue(events []Event) {
	l.mu.Lock()
	l.pending = append(events, l.pending...)
	l.mu.Unlock()
}

// MarshalJSON helper for WebSocket frames.
func (e Event) JSON() []byte {
	b, _ := json.Marshal(e)
	return b
}
