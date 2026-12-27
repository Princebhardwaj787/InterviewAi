# InterviewAI — Test Plan

**Purpose:** Define functional, integration, security, responsive, accessibility, and performance test coverage for the AI Mock Interview Platform.

---

## 1. Functional Test Plan

### 1.1 Authentication
| Test | Steps | Expected |
|---|---|---|
| Register new user | POST /api/auth/register with valid name/email/password | 201, token + user returned |
| Register duplicate email | POST /api/auth/register with existing email | 409, error message |
| Login valid credentials | POST /api/auth/login with correct email/password | 200, token + user returned |
| Login invalid password | POST /api/auth/login with wrong password | 401, "Invalid email or password" |
| Login deactivated user | POST /api/auth/login with isActive=false | 403, account deactivated message |
| Get current user | GET /api/auth/me with valid Bearer token | 200, user data |
| Get current user no token | GET /api/auth/me without token | 401, missing token |
| Get current user expired token | GET /api/auth/me with expired token | 401, token expired |

### 1.2 Interview creation
| Test | Steps | Expected |
|---|---|---|
| Create interview (standard) | POST /api/interviews with valid role/difficulty/count/mode | 201, interview + questions |
| Create interview unauthenticated | POST /api/interviews without token | 401 |
| Create interview invalid role | POST with role="invalid" | 400 |
| Create interview invalid count | POST with count=2 or count=11 | 400 |
| Create interview invalid company | POST with company slug that doesn't exist | 400, "Invalid company selected" |
| Create interview no questions | POST for role with no seeded questions | 404, "No questions available" |
| Create interview adaptive mode | POST with mode="adaptive", count=1 | 201, 1 question generated |
| Create interview resume-based | POST with mode="resume-based", valid resumeId | 201, questions from resume skills |
| Create interview resume-based no resume | POST with mode="resume-based", no resume | 400 or 404 |

### 1.3 Interview room
| Test | Steps | Expected |
|---|---|---|
| Get interview by ID | GET /api/interviews/:id as owner | 200, interview + answers |
| Get interview by ID wrong user | GET /api/interviews/:id as different user | 403 |
| Get interview by ID invalid ID | GET /api/interviews/not-an-id | 400 |
| Save answer | POST /api/interviews/:id/answers with questionId + answerText | 200, answer + evaluation |
| Save answer completed interview | POST when status="completed" | 400 |
| Save answer wrong question | POST with questionId not in interview | 400 |
| Complete interview | POST /api/interviews/:id/complete | 200, overallScore calculated |
| Complete interview twice | POST /api/interviews/:id/complete again | 200 (idempotent due to status check) |

### 1.4 Results
| Test | Steps | Expected |
|---|---|---|
| Get interview report | GET /api/interviews/:id/report | 200, interview + items with evaluations |
| Get report PDF | GET /api/interviews/:id/report.pdf | 200, PDF binary |
| Get report wrong user | GET /api/interviews/:id/report as different user | 403 |

### 1.5 Dashboard
| Test | Steps | Expected |
|---|---|---|
| Get dashboard stats | GET /api/dashboard/stats | 200, stats with scoreTrend + topicPerformance |
| Get dashboard unauthenticated | GET /api/dashboard/stats without token | 401 |

---

## 2. Integration Test Plan

| Test | Steps | Expected |
|---|---|---|
| Full interview flow | Register → Login → Create interview → Save answers → Complete → View report | All steps 200, data consistent |
| Answer → evaluation persistence | Save answer → GET interview → verify evaluation.score stored | Score matches API response |
| Score aggregation | Complete interview → GET dashboard stats → verify overallScore matches average | Rounded to 1 decimal |
| Protected route redirect | Access /dashboard without token → redirect to /login with `from` state | Login page shown, `from`=/dashboard |
| Token expiry | Use expired token on protected endpoint → 401 → client clears token | Redirect to login |

---

## 3. Security Test Plan

| Test | Steps | Expected |
|---|---|---|
| Cross-user interview access | User A creates interview, User B tries GET /api/interviews/:id | 403 |
| Cross-user answer access | User A saves answer, User B tries POST /api/interviews/:id/answers | 403 |
| JWT tampering | Send request with tampered token signature | 401, invalid token |
| Missing Authorization header | GET /api/interviews without header | 401 |
| CORS origin not allowed | Request from origin not in CLIENT_URL | 403, CORS policy error |
| Input sanitization | POST with `$where` or `.` keys in body | Keys stripped by sanitizeInput |
| Rate limiting auth | 100+ rapid login attempts from same IP | 429 (production only) |
| Rate limiting API | 1000+ rapid API requests from same IP | 429 (production only) |

---

## 4. Accessibility Test Plan

| Test | Method | Expected |
|---|---|---|
| Keyboard navigation | Tab through all interactive elements on Login, Register, Dashboard, InterviewSession | Focus visible, logical order |
| Focus indicators | Verify `focus:ring-2` on Button, Input, NavLink | Visible focus ring |
| ARIA labels | Check buttons have `aria-label` or visible text | All buttons accessible |
| Role attributes | Check `role="alert"` on Alert, `aria-live="polite"` on timer | Screen reader announcements |
| Reduced motion | OS `prefers-reduced-motion: reduce` + in-app toggle | Animations collapse to opacity/instant |
| Color contrast | Verify text contrast ratios on dark background | WCAG AA minimum |
| Semantic HTML | Check `<button>` for actions, `<label>` for inputs | Proper semantics |

---

## 5. Responsive Test Plan

| Viewport | Pages to test | Expected |
|---|---|---|
| 360px (mobile) | Landing, Login, Register, Dashboard, InterviewSession, Results | No horizontal overflow, readable text, tappable targets |
| 768px (tablet) | All pages | Layout adapts, navigation usable |
| 1280px (desktop) | All pages | Full layout, hover effects work |
| 1920px (large desktop) | All pages | Content centered, max-width respected |

---

## 6. Performance Test Plan

| Test | Tool | Target |
|---|---|---|
| Lighthouse landing page | Lighthouse desktop | Performance ≥ 90, Accessibility = 100 |
| Lighthouse dashboard | Lighthouse desktop | Performance ≥ 90 |
| Bundle size | `npm run build` output | No chunk > 500kB gzip without justification |
| Core Web Vitals | Lighthouse / field data | LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1 |

---

## 7. Animation Test Plan

| Test | Method | Expected |
|---|---|---|
| Reduced motion | OS preference + in-app toggle | No continuous motion, no hover lifts |
| Page transitions | Navigate between routes | Concurrent enter/exit, < 0.5s |
| Orb states | InterviewSession idle/listening/thinking/error | CSS/SVB orb reacts to state, no WebGL |
| Cleanup | Unmount InterviewSession, verify no RAF leaks | No timers/observers left running |
| Tab hidden | Switch tab during interview, return | Animation paused, no loop multiplication |

---

## 8. Commands

```bash
# Client tests
cd client && npm run test

# Server tests
cd server && npm test

# Client build
cd client && npm run build

# Lighthouse
cd client && npm run dev  # then: npx lighthouse http://localhost:5174 --preset=desktop --output=json
```

---

## 9. Coverage Gaps

- No E2E tests (Cypress/Playwright) — all testing is unit/integration via Vitest/Jest + Testing Library/Supertest
- No visual regression testing
- No load/stress testing for concurrent users
- No production environment testing (all tests run against localhost/memory-server)
