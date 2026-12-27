# InterviewAI — Debug Audit Report (Phase 0)

**Date:** 2026-12-27
**Scope:** Full repository (client/ + server/)
**Status:** READ ONLY — no application code modified

---

## 1. Stack Discovery

| Area | Finding |
|---|---|
| Repo layout | Monorepo: `client/` + `server/`, each with own `package.json` + `package-lock.json` (npm). No lockfile mixing. |
| Client framework | React 19.3.1 / ReactDOM 19.3.1, Vite 8.4.4 + `@vitejs/plugin-react`. JavaScript (ES modules, `.jsx`), **not** TypeScript. |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite` + `tailwindcss 4.3.5`) + hand-written CSS custom properties in `src/index.css`. |
| Router | React Router v7.18.8 (`BrowserRouter`, lazy routes + `Suspense`, `ProtectedRoute`, `RoleRoute`). |
| State | `AuthContext` (localStorage JWT), `GamificationContext`, local `useState`. No Redux/Zustand. |
| Data fetching | Axios (`src/services/api.js`) with 401→logout interceptor; 15s default timeout. Native `fetch` + SSE for `/conversations/:id/message` streaming. |
| Animation libs | `framer-motion 15.0.3`, `gsap 3.15.1`, `lenis 1.3.32`, `@react-three/fiber 9.8.2` (React 19 compatible), `@react-three/drei 10.7.9`. All pre-installed. |
| R3F compatibility | R3F v9 + React 19 = compatible. Not yet imported in source. |
| Charts | Recharts 3.11.3 (`ScoreTrendChart`, `TopicPerformanceChart`). |
| Other | `@monaco-editor/react`, `socket.io-client`, `vite-plugin-pwa` (PWA). |
| Testing (client) | Vitest 2.1.8 + `@testing-library/*` + `jsdom`, tests in `src/test/`. |
| Testing (server) | Jest 30.5.2 + Supertest + mongodb-memory-server, tests in `server/tests/`. |
| Server | Node ESM, Express 5.3.0, MongoDB/Mongoose 9.13.6, JWT + bcryptjs. |
| Scripts | Client: `dev`, `build`, `preview`, `test`. **No lint, no typecheck** (JS project). Server: `start`, `dev`, `seed`, `test`. |

---

## 2. Application Map

### Client routes (`client/src/App.jsx`)

| Route | Page | Guard | Purpose |
|---|---|---|---|
| `/` | Landing | public | Marketing hero + features + CTAs |
| `/login` | Login | public | Sign-in form |
| `/register` | Register | public | Sign-up form |
| `/dashboard` | Dashboard | Protected | Stats, Recharts, recent interviews, empty state |
| `/interviews/new` | InterviewSetup | Protected | Role/difficulty/company/mode/count → create interview |
| `/interviews/:id` | InterviewSession | Protected | Theory/coding Q&A, timer, mic, submit, auto-resume |
| `/interviews/:id/results` | Results | Protected | Overall score, ScoreBar per question, strengths/improvements, PDF |
| `/live-interview` | LiveInterview | Protected | Conversational AI interviewer, SSE stream, mic + TTS |
| `/conversations/:id/report` | ConversationReport | Protected | Live interview summary, score cards, recommendation |
| `/badges` | Badges | Protected | Gamification badges |
| `/leaderboard` | Leaderboard | Protected | Gamification leaderboard |
| `/peer` | PeerLobby | Protected | Peer mock interview lobby |
| `/peer/room/:id` | PeerRoom | Protected | Peer mock interview room |
| `/roadmap` | Roadmap | Protected | Learning roadmap |
| `/review` | Review | Protected | Review weak topics |
| `/settings` | Settings | Protected | Profile, email preferences |
| `/admin` | AdminArea | Role: admin | Admin dashboard |
| `/tpo` | TpoDashboard | Role: tpo | TPO dashboard |
| `*` | NotFound | public | 404 |

### Server routes (`server/src/app.js`)

| Route | Controller | Auth | Purpose |
|---|---|---|---|
| `POST /api/auth/register` | authController.register | public | User registration |
| `POST /api/auth/login` | authController.login | public | User login |
| `GET /api/auth/me` | authController.getMe | protected | Get current user |
| `PATCH /api/auth/profile` | authController.updateProfile | protected | Update name/email |
| `PATCH /api/auth/preferences` | authController.updateEmailPreferences | protected | Update email prefs |
| `POST /api/interviews` | interviewController.createInterview | protected | Create interview + generate questions |
| `GET /api/interviews` | interviewController.getMyInterviews | protected | List user's interviews |
| `GET /api/interviews/:id` | interviewController.getInterviewById | protected | Get interview + answers |
| `POST /api/interviews/:id/answers` | interviewController.saveAnswer | protected | Save answer + AI evaluation |
| `POST /api/interviews/:id/complete` | interviewController.completeInterview | protected | Mark interview complete + score |
| `GET /api/interviews/:id/report` | interviewController.getInterviewReport | protected | Full interview report |
| `GET /api/interviews/:id/report.pdf` | interviewController.getInterviewReportPdf | protected | PDF report |
| `GET /api/dashboard/stats` | dashboardController.getDashboardStats | protected | Dashboard analytics |
| `GET /api/health` | inline | public | Health check + DB status |
| +13 more routes | various | mixed | Companies, resumes, conversations, gamification, leaderboard, daily-challenge, peer, roadmap, review, admin, org |

### Database models (`server/src/models/`)

| Model | Key fields | Ownership |
|---|---|---|
| User | name, email, password, role, isActive, xp, level, badges, emailPreferences | — |
| Interview | user (ref), role, difficulty, company, mode, questions[], status, overallScore, createdAt | user |
| Answer | interview (ref), question (ref), answerText, timeTaken, evaluation | interview → user |
| Question | text, role, difficulty, type, topic, idealPoints, source | — |
| Conversation, PeerSession, DailyChallengeAttempt, etc. | various | user |

---

## 3. Functional State Map

| Screen | States | Source |
|---|---|---|
| Login/Register | idle, validating, submitting, disabled(btn), field error, API error, success→navigate, loading(session check) | local form state + axios |
| Protected routes | loading(`Verifying your session...`), authed, redirect→login | `useAuth.loading`/`user` |
| Dashboard | loading(skeleton), error(retry btn), empty(`No interviews yet`), success(stats+charts+table) | `api.get(/dashboard/stats)` |
| InterviewSetup | idle, companies loading, submitting(`Preparing Interview…`), disabled(btn), error | `api.post(/interviews)` |
| InterviewSession | loading(skeleton), error, active Q&A, timer-low(amber), submitting(`Evaluating…`), disabled(editor/btn), success→results | `api.get`/`post`, `setInterval` timer |
| Results | loading(skeleton), error(retry), success(score + per-question cards + PDF download) | `api.get(/interviews/:id/report)` |
| LiveInterview | idle form, starting(`Connecting…`), sending/streaming/thinking, speaking(isSpeaking), listening(isListening), hands-free, ended, error, retry-last-message | SSE stream + Web Speech API |
| ConversationReport | loading(`Generating your report…`), error(retry), success(summary + scores + strengths/improvements) | `api.post(/conversations/:id/end)` |
| Settings | idle, saving, success(msg), error(msg) | `api.patch` |
| Mic | supported/not, isListening, error(denied/service/no-speech/network) | `useSpeechRecognition` (Web Speech API) |
| TTS | supported, isSpeaking, muted, voices | `useSpeechSynthesis` (speechSynthesis) |

---

## 4. User Journeys

1. **Sign up / sign in / sign out** — `AuthContext.login`/`register`/`logout`, JWT in localStorage, `/api/auth/*`, redirects with `from` state.
2. **Dashboard & history** — `/api/dashboard/stats`, recent interviews table with Resume/View Report links.
3. **Create/start interview** — `InterviewSetup` → `api.post(/interviews)` → `/interviews/:id`.
4. **Interview room** — theory (2 min) / coding (10 min, Monaco), timer, auto-submit on timeout, resume on refresh, Web Speech dictation, AI evaluation per answer, adaptive difficulty.
5. **Submit & evaluate** — `api.post(/interviews/:id/answers)`, celebration via `GamificationContext.celebrate`, route to results.
6. **Results & history** — `/api/interviews/:id/report`, PDF download, revisit via dashboard table.
7. **Live conversational interview** — `/conversations/start`, SSE streaming, mic/TTS, `/conversations/:id/end`, report.

---

## 5. Baseline

| Check | Command | Result |
|---|---|---|
| Client tests | `cd client && npm run test` | **PASS** — 5 files, 15 tests, ~6s |
| Server tests | `cd server && npm test` | **PASS** — 4 suites, 11 tests, ~34s |
| Client build | `cd client && npm run build` | **PASS** — 1224 modules transformed |
| Lint | — | No lint script exists |
| Type check | — | No typecheck (JS project) |

---

## 6. Confirmed Bugs & Risks (Bug Register)

| ID | Severity | Category | Affected | Description | Root Cause |
|---|---|---|---|---|---|
| AIMI-001 | MEDIUM | Functional | `client/src/pages/InterviewSession.jsx:97,159` | `setLanguage(currentQuestion.type === "coding" ? "javascript" : "javascript")` — both ternary branches return `"javascript"`. Theory questions default to an irrelevant language. | Copy-paste error in ternary expression |
| AIMI-002 | MEDIUM | Functional | `client/src/pages/InterviewSession.jsx:123` | `shownScore` variable assigned `adaptedDifficulty` (a difficulty string like `"easy"`), not a score. Misleading naming but logic works for difficulty comparison. | Misleading variable name |
| AIMI-003 | MEDIUM | Performance/Integration | `client/src/services/api.js:16` | Default axios timeout is 15s. AI evaluation could exceed this, causing answer save to fail mid-evaluation. Interview creation overrides to 45s but `saveAnswer` does not. | Hardcoded timeout too short for AI calls |
| AIMI-004 | LOW | Functional | `client/src/pages/InterviewSetup.jsx:93` | `timeout: 45000` override on interview creation only; inconsistent with default 15s. | Inconsistent timeout config |
| AIMI-005 | LOW | Resilience | `server/src/server.js:29` | `startEmailScheduler()` called without try/catch. If it throws, server crashes on startup. | Unhandled scheduler error |
| AIMI-006 | LOW | Security/Reliability | `client/src/pages/InterviewSession.jsx:167-219` | No client-side debounce beyond `submittingRef`. Rapid double-click could theoretically double-submit before state updates. | Missing request dedup |
| AIMI-007 | INFORMATIONAL | UX | `client/src/pages/Dashboard.jsx:44` | Dashboard error state shows generic message without distinguishing network vs auth error. | Generic error handling |

---

## 7. Severity-Ranked Repair Order

1. **AIMI-001** (MEDIUM) — Fix ternary in InterviewSession language default
2. **AIMI-002** (MEDIUM) — Rename `shownScore` → `shownDifficulty` for clarity
3. **AIMI-003** (MEDIUM) — Increase/override timeout for answer save API call
4. **AIMI-004** (LOW) — Align timeout constants across API calls
5. **AIMI-005** (LOW) — Wrap `startEmailScheduler()` in try/catch
6. **AIMI-006** (LOW) — Add request dedup/flag for answer submission
7. **AIMI-007** (INFORMATIONAL) — Improve dashboard error specificity

---

## 8. Commands to Verify

```bash
# Client
cd client
npm run test      # vitest — expect 15/15 pass
npm run build     # vite build — expect success

# Server
cd server
npm test          # jest — expect 11/11 pass

# Dev servers (separate terminals)
cd client && npm run dev      # :5173 (or --port 5174)
cd server && npm run dev      # :5000
```

---

## 9. Next Recommended Phase

**Phase 1 — Startup, Build, Routing, and Environment.** Fix AIMI-003 (timeout), AIMI-005 (email scheduler crash), and any startup/build/config defects. Verify direct page refresh, navigation, protected routes, and logout redirects.

STOP — awaiting your approval to begin Phase 1.
