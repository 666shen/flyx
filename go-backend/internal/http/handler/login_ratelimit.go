package handler

import (
	"net/http"
	"strings"
	"sync"
	"time"
)

const (
	loginFailWindow       = 10 * time.Minute
	loginFailMaxAttempts  = 10
	loginFailLockDuration = 10 * time.Minute
	loginFailMaxTrackedIP = 1024
)

type loginFailRecord struct {
	count       int
	windowStart time.Time
	lockedUntil time.Time
}

// loginFailureLimiter throttles repeated failed password attempts per client IP.
// Its zero value is ready to use.
type loginFailureLimiter struct {
	mu      sync.Mutex
	records map[string]*loginFailRecord
}

func authRateLimitKey(r *http.Request) string {
	if ip := resolvePeerClientIP(r); ip != nil {
		return ip.String()
	}
	if r == nil {
		return ""
	}
	return strings.TrimSpace(r.RemoteAddr)
}

func (l *loginFailureLimiter) allow(key string, now time.Time) bool {
	if l == nil || key == "" {
		return true
	}
	l.mu.Lock()
	defer l.mu.Unlock()

	rec := l.records[key]
	if rec == nil {
		return true
	}
	if !rec.lockedUntil.IsZero() && now.Before(rec.lockedUntil) {
		return false
	}
	if now.Sub(rec.windowStart) > loginFailWindow {
		delete(l.records, key)
	}
	return true
}

func (l *loginFailureLimiter) recordFailure(key string, now time.Time) {
	if l == nil || key == "" {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()

	if l.records == nil {
		l.records = make(map[string]*loginFailRecord)
	}
	if len(l.records) >= loginFailMaxTrackedIP {
		for k, rec := range l.records {
			if now.Sub(rec.windowStart) > loginFailWindow && now.After(rec.lockedUntil) {
				delete(l.records, k)
			}
		}
		if len(l.records) >= loginFailMaxTrackedIP {
			clear(l.records)
		}
	}

	rec := l.records[key]
	if rec == nil || now.Sub(rec.windowStart) > loginFailWindow {
		l.records[key] = &loginFailRecord{
			count:       1,
			windowStart: now,
		}
		return
	}
	rec.count++
	if rec.count >= loginFailMaxAttempts {
		rec.lockedUntil = now.Add(loginFailLockDuration)
	}
}

func (l *loginFailureLimiter) reset(key string) {
	if l == nil || key == "" {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.records, key)
}
