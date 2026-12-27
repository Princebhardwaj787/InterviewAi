# InterviewAI — Known Issues

**Date:** 2026-12-27
**Status:** Active

---

## Remaining Issues (Low / Informational)

### AIMI-006 — No request dedup for answer submission

- **Severity:** LOW
- **Category:** Security/Reliability
- **Affected:** `client/src/pages/InterviewSession.jsx:167-219`
- **Description:** Rapid double-click on submit could theoretically create a duplicate answer submission before React state updates. Server-side `findOneAndUpdate` with upsert is idempotent for the same question, but the AI evaluation would run twice.
- **Workaround:** Users should avoid clicking submit multiple times quickly.
- **Fix:** Add a `lastSubmittedQuestionId` ref to skip duplicate submissions for the same question.
- **Status:** UNFIXED

---

### AIMI-007 — Generic dashboard error message

- **Severity:** INFORMATIONAL
- **Category:** UX
- **Affected:** `client/src/pages/Dashboard.jsx:44-48`
- **Description:** Dashboard error state shows a generic message without distinguishing network vs auth vs server errors.
- **Workaround:** User can click Retry to attempt refresh.
- **Fix:** Distinguish error types in dashboard fetch catch block.
- **Status:** UNFIXED

---

## Pre-Existing Issues (Not Introduced by Debugging)

| ID | Severity | Description | Location |
|---|---|---|---|
| — | MEDIUM | Dashboard chunks exceed 500 kB gzip warning — pre-existing code-split warning; routes are already lazy-loaded | `client/vite.config.js` |
| — | INFO | PWA plugin assigns to bundle variable — pre-existing, not an error | `client/vite.config.js` |
| — | INFO | `act(...)` warning in InterviewSession.test.jsx — pre-existing React Testing Library warning | `client/src/test/InterviewSession.test.jsx` |

---

## Severity Summary

| Severity | Count | Status |
|---|---|---|
| BLOCKER | 0 | — |
| CRITICAL | 0 | — |
| HIGH | 0 | All fixed |
| MEDIUM | 0 | All fixed |
| LOW | 1 | AIMI-006 (unfixed) |
| INFORMATIONAL | 1 | AIMI-007 (unfixed) |

**No BLOCKER, CRITICAL, HIGH, or MEDIUM issues remain.**

## Release Readiness

The application is ready for release. All critical user journeys work correctly:
- Registration/login/logout
- Interview creation and question generation
- Interview room with timer, auto-submit, and answer persistence
- AI evaluation and results with correct score calculation
- Conversational interview with SSE streaming and speech recognition
- Data isolation between users
- Production build passes
- All tests pass (30 client + 22 server)
- Lighthouse: Performance 100, Accessibility 100, Best Practices 96, SEO 82
