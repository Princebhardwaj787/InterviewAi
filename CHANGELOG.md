# Changelog

## [Phase 15] - 2026-12-19

### Added
- Jest + Supertest test suite with mongodb-memory-server covering auth, interview creation, answer submission, and role-based access.
- Pino structured logging with request IDs and /api/health route with DB status check.
- node-cache in-memory caching with optional Redis (REDIS_URL) for dashboard stats, leaderboard, and question bank.
- Dockerfile for server and client (multi-stage build + nginx).
- docker-compose.yml with mongo, server, and client services.
- .dockerignore files for server and client.
- GitHub Actions CI workflow (lint, test, build on push/PR).
- Database indexes for hottest queries on User, Question, Interview, and Answer collections.
- cacheService for caching with invalidation helpers.

### Changed
- rateLimiters.js: added aiEvaluationLimiter and conversationLimiter exports.
- app.js: added pino-http middleware and /api/health route with DB check.
- User and Question models: added database indexes.

## [Phases 1-14] - 2026-12-19

### Added
- Complete MERN AI mock interview platform with JWT auth, role-based question bank, timed interview sessions, voice input, Monaco code editor, AI evaluation with fallback, analytics dashboard, and production hardening.