# InterviewAI

**InterviewAI** is a full-stack MERN AI mock interview platform that helps students and developers practice technical, DSA, and behavioral interviews with structured feedback, voice dictation, a live coding round, and performance analytics.

---

## Features

- **JWT Authentication:** Secure registration, login, persistent sessions via `/api/auth/me`, bcrypt password hashing, and protected routes on both client and server.
- **Role-Based Question Bank:** 45 seeded questions across `frontend`, `backend`, `fullstack`, `dsa`, and `hr` roles and `easy`, `medium`, and `hard` difficulties (including 11 coding challenges).
- **Timed Interview Sessions:** One question at a time with progress tracking, auto-submit on timeout, and automatic resume on page refresh (2 min for theory, 10 min for coding).
- **Voice Input (Web Speech API):** Dictate answers directly into the textarea with live recording feedback and graceful fallback on unsupported browsers.
- **Coding Round (Monaco Editor):** Dark-theme Monaco code editor supporting JavaScript, Python, C++, and Java with dedicated code-review prompting.
- **AI Evaluation & Reports:** Strict JSON evaluation via Google Gemini (`score`, `clarity`, `technicalDepth`, `strengths`, `improvements`, `idealAnswer`) with single retry and automatic fallback evaluator when offline or unconfigured.
- **Analytics Dashboard:** Aggregated MongoDB metrics with Recharts score-trend line chart, topic-performance bar chart highlighting weakest topics, and recent interviews table.
- **Production Hardening:** Rate limiting, Express-5-safe NoSQL input sanitization, Helmet headers, strict CORS, body size limits, global React ErrorBoundary, 404 page, and loading skeletons.

---

## Tech Decisions

- **Express 5** chosen over Fastify for its mature middleware ecosystem (Helmet, CORS, rate-limiting) and direct Mongoose integration.
- **MongoDB + Mongoose** chosen for flexible document schemas needed for nested interview questions and answer evaluations.
- **Google Gemini** for AI evaluation with a length-based fallback evaluator when the API key is unset, ensuring the app works offline.
- **Jest + Supertest** with mongodb-memory-server for isolated, fast, deterministic integration tests.
- **Pino** for structured JSON logging with request IDs for production observability.
- **node-cache** with optional Redis when `REDIS_URL` is set, for caching dashboard stats, leaderboard, and question bank.
- **Docker + docker-compose** for reproducible local development and deployment.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, Axios, Recharts, Monaco Editor (`@monaco-editor/react`), Web Speech API |
| **Backend** | Node.js (ES Modules), Express 5, MongoDB, Mongoose 9 |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `express-rate-limit`, `helmet`, `cors`, custom NoSQL input sanitizer |
| **AI** | Google Gemini REST API (`gemini-2.5-flash`) with fallback evaluator |
| **Deployment** | MongoDB Atlas, Render (backend), Vercel (frontend) |

---

## Architecture Diagram

```mermaid
flowchart LR
  User["User (Browser)"] --> Client["React + Vite Client (Vercel)"]
  Client -->|"Axios + Bearer JWT"| API["Express 5 API (Render)"]
  API -->|"Mongoose ODM"| DB[("MongoDB Atlas")]
  API -->|"Strict JSON Prompt"| Gemini["Google Gemini API"]
  Client -.->|"Voice Dictation"| Speech["Web Speech API"]
  Client -.->|"Code Round"| Monaco["Monaco Editor"]
```

---

## Folder Structure

```text
Mern/
├── render.yaml
├── .gitignore
├── README.md
├── server/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/
│       │   └── db.js
│       ├── models/
│       │   ├── User.js
│       │   ├── Question.js
│       │   ├── Interview.js
│       │   └── Answer.js
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── interviewController.js
│       │   └── dashboardController.js
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── interviewRoutes.js
│       │   └── dashboardRoutes.js
│       ├── middleware/
│       │   ├── authMiddleware.js
│       │   ├── errorHandler.js
│       │   ├── rateLimiters.js
│       │   └── sanitizeInput.js
│       ├── services/
│       │   └── aiService.js
│       └── seed/
│           └── seedQuestions.js
└── client/
    ├── .env.example
    ├── .gitignore
    ├── index.html
    ├── package.json
    ├── vercel.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── services/
        │   └── api.js
        ├── context/
        │   └── AuthContext.jsx
        ├── hooks/
        │   └── useSpeechRecognition.js
        ├── components/
        │   ├── Alert.jsx
        │   ├── ErrorBoundary.jsx
        │   ├── Loader.jsx
        │   ├── Navbar.jsx
        │   ├── ProtectedRoute.jsx
        │   ├── ScoreTrendChart.jsx
        │   ├── Skeleton.jsx
        │   └── TopicPerformanceChart.jsx
        └── pages/
            ├── Landing.jsx
            ├── Login.jsx
            ├── Register.jsx
            ├── Dashboard.jsx
            ├── InterviewSetup.jsx
            ├── InterviewSession.jsx
            ├── Results.jsx
            └── NotFound.jsx
```

---

## API Endpoints

All responses follow a consistent JSON envelope: `{ "success": boolean, "message": string, "data": object | null }`.

| Method | Endpoint | Auth | Rate Limit | Description |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | None | Server health check |
| `POST` | `/api/auth/register` | Public | 20 / 15m | Register a new user and return JWT |
| `POST` | `/api/auth/login` | Public | 20 / 15m | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Bearer | 20 / 15m | Fetch authenticated user profile |
| `POST` | `/api/interviews` | Bearer | 120 / 15m | Create interview with 3–10 random matching questions |
| `GET` | `/api/interviews` | Bearer | 120 / 15m | List current user's interviews |
| `GET` | `/api/interviews/:id` | Bearer | 120 / 15m | Get interview details and saved answers |
| `POST` | `/api/interviews/:id/answers` | Bearer | 30 / 15m | Save and evaluate one answer via AI/fallback |
| `POST` | `/api/interviews/:id/complete` | Bearer | 120 / 15m | Mark interview completed and compute `overallScore` |
| `GET` | `/api/interviews/:id/report` | Bearer | 120 / 15m | Fetch full report with questions, answers, and evaluations |
| `GET` | `/api/dashboard/stats` | Bearer | 120 / 15m | Aggregated stats, score trend, topic breakdown, recent sessions |

---

## Local Setup

### Prerequisites
- Node.js 20+ (tested on v24.4.0)
- MongoDB running locally or a MongoDB Atlas cluster URI
- Optional: Google Gemini API key (falls back to a length-based mock evaluator if omitted)

### 1. Backend (`/server`)
```bash
cd server
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
# Edit .env with your MONGO_URI, JWT_SECRET, and optional GEMINI_API_KEY
npm run seed           # Seeds 45 questions (idempotent upsert)
npm run dev            # Starts API at http://localhost:5000
```

### 2. Frontend (`/client`)
```bash
cd client
npm install
cp .env.example .env   # On Windows PowerShell: Copy-Item .env.example .env
npm run dev            # Starts app at http://localhost:5173
```

### 3. Run Tests
```bash
# Backend tests
cd server
npm test

# Frontend tests
cd client
npm run test
```

---

## Environment Variables

### Server (`server/.env`)

| Variable | Required | Default / Example | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Recommended | `production` | Controls logging format and masks 500 messages in production |
| `PORT` | No | `5000` | Port for the Express server |
| `MONGO_URI` | Yes | `mongodb://127.0.0.1:27017/interviewai` | MongoDB connection string |
| `JWT_SECRET` | Yes | *(strong random string)* | Secret key for signing 7-day JWTs |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed CORS origin(s), comma-separated for multiple |
| `GEMINI_API_KEY` | No | *(Gemini API key)* | Enables live AI evaluation; falls back to mock evaluator if unset |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model identifier |
| `REDIS_URL` | No | *(Redis connection URL)* | Optional Redis for caching |

### Client (`client/.env`)

| Variable | Required | Default / Example | Description |
| --- | --- | --- | --- |
| `VITE_API_URL` | Yes | `http://localhost:5000/api` | Base URL for backend API requests |

---

## Docker

```bash
# Start all services
docker compose up -d

# Stop all services
docker compose down
```

---

## Database Indexes

| Collection | Index | Reason |
| --- | --- | --- |
| `users` | `{ role: 1, isActive: 1 }` | Fast filtering by role and active status for admin user management |
| `users` | `{ role: 1, organization: 1 }` | Efficient TPO student queries filtered by organization |
| `users` | `{ email: 1 }` (unique) | Fast login lookup and duplicate prevention |
| `questions` | `{ role: 1, difficulty: 1 }` | Speeds up question bank filtering by role and difficulty |
| `questions` | `{ text: 1, role: 1 }` (unique) | Prevents duplicate questions and enables upsert deduplication |
| `questions` | `{ topic: 1 }` | Accelerates topic-based question retrieval |
| `questions` | `{ source: 1 }` | Filters questions by source (seed, ai, admin) |
| `interviews` | `{ user: 1, createdAt: -1 }` | Fast user interview history queries |
| `answers` | `{ interview: 1, question: 1 }` | Quick lookup of answers for a specific interview question |

---

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write access and save the credentials.
3. Under **Network Access**, allow connections from your deployment IPs (or `0.0.0.0/0` for Render's dynamic IPs).
4. Copy the connection string (`mongodb+srv://...`), append `/interviewai`, and set it as `MONGO_URI`.
5. Run `npm run seed` once locally with `MONGO_URI` pointing to Atlas to populate the 45 questions.

### 2. Backend on Render
1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select this repo (it reads `render.yaml`), or create a Web Service with Root Directory `server`, Build Command `npm install`, Start Command `npm start`, and Health Check Path `/api/health`.
3. Set `MONGO_URI`, `CLIENT_URL` (your Vercel URL), and `GEMINI_API_KEY`. (`JWT_SECRET` is auto-generated by `render.yaml`.)

### 3. Frontend on Vercel
1. In Vercel, import the repository and set **Root Directory** to `client`.
2. Framework Preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
3. Add environment variable `VITE_API_URL` pointing to `https://<your-render-service>.onrender.com/api`.
4. `client/vercel.json` handles SPA rewrites so direct refreshes on `/dashboard` or `/interviews/:id/results` work cleanly.
5. Copy the deployed Vercel URL back into Render's `CLIENT_URL` environment variable and redeploy the backend if needed.

---

## Screenshots

| View | Screenshot |
| --- | --- |
| Landing & Auth | *Add screenshot at `docs/screenshots/landing.png`* |
| Analytics Dashboard | *Add screenshot at `docs/screenshots/dashboard.png`* |
| Coding Round (Monaco) | *Add screenshot at `docs/screenshots/coding-session.png`* |
| AI Evaluation Report | *Add screenshot at `docs/screenshots/results.png`* |

---

## Future Improvements

- Sandbox execution and automated unit test grading for coding submissions.
- Follow-up conversational interviewer questions driven by candidate responses.
- Downloadable PDF interview reports and shareable summary links.
- HttpOnly cookie refresh-token authentication and OAuth sign-in (Google/GitHub).
- Admin dashboard for managing questions and viewing cohort-level analytics.
- Resume parsing to tailor mock interview questions to a candidate's projects and target job description.

---

## CHANGELOG

### Phase 15 (Engineering Quality)
- Added Jest + Supertest test suite with mongodb-memory-server for auth, interview, and role-based access tests.
- Added pino logging with request IDs and /api/health route with DB status check.
- Added node-cache with optional Redis caching for dashboard stats, leaderboard, and question bank.
- Added Dockerfiles for server and client, docker-compose.yml with mongo, server, and client services.
- Added .dockerignore files for server and client.
- Added GitHub Actions CI workflow (lint, test, build).
- Added database indexes for hottest queries on User, Question, Interview, and Answer collections.
- Added cacheService for in-memory and optional Redis caching with invalidation helpers.

### Phases 1-14
- Complete MERN AI mock interview platform with all features listed above.