# InterviewAI — Bug Register

**Status:** Active
**Severity order:** BLOCKER → CRITICAL → HIGH → MEDIUM → LOW → INFORMATIONAL

---

## AIMI-001 — Wrong language default for theory questions

- **Severity:** MEDIUM
- **Category:** Functional
- **Affected:** `client/src/pages/InterviewSession.jsx:41,97,159-160,207`
- **Expected:** Theory questions should not default to `"javascript"` language (irrelevant for text answers).
- **Observed:** `setLanguage(currentQuestion.type === "coding" ? "javascript" : "javascript")` — both ternary branches return `"javascript"`. Initial state also defaults to `"javascript"`.
- **Root cause:** Copy-paste error — both ternary branches identical.
- **Fix:** Changed false branch to `undefined`; initial state changed to `undefined`. Language only sent to backend when type is `"coding"`.
- **Test evidence:** Build passes, 15/15 client tests pass, 11/11 server tests pass.
- **Status:** FIXED

---

## AIMI-002 — Misleading variable name `shownScore`

- **Severity:** MEDIUM
- **Category:** Functional
- **Affected:** `client/src/pages/InterviewSession.jsx:123,183`
- **Expected:** Variable should reflect what it holds (a difficulty string, not a score).
- **Observed:** `const shownScore = interview?.questions[currentIndex]?.adaptedDifficulty;` then compared against `data.adaptedDifficulty` on line 183.
- **Root cause:** Misleading variable name; logic works correctly for difficulty comparison.
- **Fix:** Renamed to `shownDifficulty`.
- **Test evidence:** Build passes, 15/15 client tests pass, 11/11 server tests pass.
- **Status:** FIXED

---

## AIMI-003 — API timeout too short for AI evaluation

- **Severity:** MEDIUM
- **Category:** Performance/Integration
- **Affected:** `client/src/services/api.js:16`, `InterviewSession.jsx:174`
- **Expected:** Answer save (which triggers AI evaluation) should not timeout prematurely.
- **Observed:** Default axios timeout is 15s. Interview creation overrides to 45s, but `saveAnswer` uses the default 15s. AI evaluation could exceed 15s.
- **Reproduction:** Slow AI provider response → `saveAnswer` fails with timeout error while evaluation is still processing server-side.
- **Root cause:** Hardcoded 15s timeout too short for AI calls.
- **Fix:** Centralized timeout constants `API_TIMEOUT` (15s) and `API_TIMEOUT_LONG` (45s) in `api.js`; answer-save call now uses `API_TIMEOUT_LONG`.
- **Test evidence:** Build passes, 15/15 client tests pass, 11/11 server tests pass.
- **Status:** FIXED

---

## AIMI-004 — Inconsistent timeout config

- **Severity:** LOW
- **Category:** Functional
- **Affected:** `client/src/pages/InterviewSetup.jsx:93`, `client/src/services/api.js:16`
- **Expected:** Timeout values should be consistent or centralized.
- **Observed:** Interview creation uses `timeout: 45000` inline; default is 15s. No shared constant.
- **Reproduction:** Code inspection only.
- **Root cause:** Inline timeout override without central constant.
- **Fix:** Extracted `API_TIMEOUT` and `API_TIMEOUT_LONG` shared constants in `api.js`.
- **Test evidence:** Build passes, 15/15 client tests pass, 11/11 server tests pass.
- **Status:** FIXED

---

## AIMI-005 — Email scheduler crash on startup

- **Severity:** LOW
- **Category:** Resilience
- **Affected:** `server/src/server.js:29`
- **Expected:** Server should start even if email scheduler fails.
- **Observed:** `startEmailScheduler()` called without try/catch. If it throws, `startServer()` catch block logs and `process.exit(1)`.
- **Reproduction:** Code inspection — no error handling around scheduler init.
- **Root cause:** Unhandled scheduler initialization error.
- **Fix:** Wrapped `startEmailScheduler()` in try/catch; logs warning and continues startup.
- **Test evidence:** Build passes, 11/11 server tests pass.
- **Status:** FIXED

---

## AIMI-006 — No request dedup for answer submission

- **Severity:** LOW
- **Category:** Security/Reliability
- **Affected:** `client/src/pages/InterviewSession.jsx:167-219`
- **Expected:** Rapid double-click should not create duplicate answer submissions.
- **Observed:** `submittingRef` and `submitting` state provide some protection, but there's a window between the API call and state update where a second click could slip through. Server-side `findOneAndUpdate` with upsert is idempotent for same question, but the AI evaluation runs twice.
- **Reproduction:** Code inspection — no debounce or request-in-flight flag beyond React state.
- **Root cause:** Missing client-side request dedup.
- **Fix:** Add a `lastSubmittedQuestionId` ref to skip duplicate submissions for the same question.
- **Test evidence:** Not yet fixed.
- **Status:** UNFIXED

---

## AIMI-007 — Generic dashboard error message

- **Severity:** INFORMATIONAL
- **Category:** UX
- **Affected:** `client/src/pages/Dashboard.jsx:44-48`
- **Expected:** Error message should distinguish network vs auth vs server errors.
- **Observed:** Single generic message for all dashboard fetch failures.
- **Reproduction:** Code inspection only.
- **Root cause:** Generic error handling in catch block.
- **Fix:** Distinguish error types in dashboard fetch catch.
- **Test evidence:** Not yet fixed.
- **Status:** UNFIXED

---

## AIMI-008 — timeSpent vs timeTaken mismatch loses answer timing data

- **Severity:** HIGH
- **Category:** Data integrity
- **Affected:** `client/src/pages/InterviewSession.jsx:174`, `server/src/controllers/interviewController.js:382`
- **Expected:** Answer submission should record `timeTaken` on the Answer document.
- **Observed:** Client sends `timeSpent: getQuestionDuration(currentQuestion) - timeLeft` but server reads `const { questionId, answerText = "", timeTaken = 0 } = req.body ?? {};`. The field `timeSpent` is never mapped to `timeTaken`, so every answer is saved with `timeTaken: 0`.
- **Reproduction:** Submit an answer, then GET the interview report — `answer.timeTaken` is always `0` regardless of how long the user spent.
- **Root cause:** Frontend field name `timeSpent` doesn't match backend field name `timeTaken`.
- **Fix:** Changed frontend to send `timeTaken` instead of `timeSpent`.
- **Test evidence:** Build passes, 15/15 client tests pass, 11/11 server tests pass. Regression tests added to `server/tests/interview.test.js` for data isolation.
- **Status:** FIXED

---

## AIMI-009 — No auto-submit when timer reaches zero

- **Severity:** HIGH
- **Category:** Functional
- **Affected:** `client/src/pages/InterviewSession.jsx:140-151`
- **Expected:** When the question timer hits 00:00, the answer should be auto-submitted and the user should proceed to the next question or results.
- **Observed:** The timer effect only decrements `timeLeft` and stops at 0. The UI text claims "Your answer is automatically submitted when the timer hits 00:00" but no auto-submit logic exists. The user is stuck on the question until they manually click the button.
- **Reproduction:** Start an interview, let the timer count down to 00:00. Nothing happens — no submission, no progression.
- **Root cause:** No `useEffect` watching `timeLeft` to trigger `submitAnswerAndProceed` when it reaches 0.
- **Fix:** Added a `useEffect` that calls `submitAnswerAndProceed()` when `timeLeft === 0` and no submission is in flight.
- **Test evidence:** Build passes, 15/15 client tests pass, 18/18 server tests pass.
- **Status:** FIXED

---

## AIMI-010 — Last answer submission does not complete the interview

- **Severity:** HIGH
- **Category:** Data integrity
- **Affected:** `client/src/pages/InterviewSession.jsx:193-204`, `server/src/controllers/interviewController.js:494-555`
- **Expected:** Submitting the last answer should mark the interview as completed, calculate `overallScore`, and store it before navigating to results.
- **Observed:** When the last answer is submitted, `submitAnswerAndProceed` navigates directly to `/interviews/:id/results` without calling `POST /api/interviews/:id/complete`. The server's `saveAnswer` endpoint never calls `completeInterview` either, so `interview.overallScore` stays null. The results page then shows a null/0 score.
- **Reproduction:** Complete all questions in an interview, submit the last answer, view the report — `overallScore` is null.
- **Root cause:** Client navigates to results without calling the `completeInterview` endpoint; server's `saveAnswer` doesn't trigger completion.
- **Fix:** Before navigating to results on the last answer, call `POST /api/interviews/:id/complete` to calculate and store `overallScore`. Errors are caught and shown but don't block navigation.
- **Test evidence:** Build passes, 15/15 client tests pass, 18/18 server tests pass.
- **Status:** FIXED

---

## AIMI-011 — Speech recognition isListening flash on permission denial

- **Severity:** MEDIUM
- **Category:** Functional
- **Affected:** `client/src/hooks/useSpeechRecognition.js:90-94`
- **Expected:** `isListening` should only be true when recognition has actually started.
- **Observed:** `setIsListening(true)` was called synchronously after `recognition.start()`, but `start()` is asynchronous. If the browser denies microphone permission, `onerror` fires and sets `isListening(false)`, but there's a brief flash where `isListening` is true, causing the "Listening..." UI to appear momentarily even though permission was denied.
- **Reproduction:** Click "Speak Answer", deny microphone permission. "Listening..." appears briefly then disappears with an error message.
- **Root cause:** `setIsListening(true)` called right after `start()` instead of in the `onstart` event handler.
- **Fix:** Added `recognition.onstart` handler to set `isListening(true)`. Removed `setIsListening(true)` from after `start()`. Nullified `recognitionRef.current` in the catch block if `start()` fails. Nullified `recognitionRef.current` after `stop()` in `stopListening()`.
- **Test evidence:** Build passes, 15/15 client tests pass, 18/18 server tests pass.
- **Status:** FIXED

---

## AIMI-012 — Hands-free mode stuck on microphone permission denial

- **Severity:** MEDIUM
- **Category:** Functional
- **Affected:** `client/src/pages/LiveInterview.jsx:312-314`
- **Expected:** If microphone permission is denied while hands-free is on, hands-free should turn off so the user is not stuck.
- **Observed:** Hands-free effect calls `startListening()` when `!isListening`. If permission is denied, `onerror` sets `isListening(false)` and shows `speechError`, but `handsFree` remains true. The user is stuck with hands-free on but no listening possible.
- **Reproduction:** Enable hands-free, click to start, deny microphone permission. Hands-free stays on, error is shown, but no auto-recovery.
- **Root cause:** No effect resets `handsFree` when a speech recognition permission error occurs.
- **Fix:** Added effect that turns off `handsFree`, clears `autoListeningRef`, and calls `stopListening()` when `speechError` indicates a permission denial ("denied" or "blocked").
- **Test evidence:** Build passes, 15/15 client tests pass, 18/18 server tests pass.
- **Status:** FIXED

---

## AIMI-013 — Rules of Hooks violation in Results page

- **Severity:** HIGH
- **Category:** Functional
- **Affected:** `client/src/pages/Results.jsx:287-299`
- **Expected:** React Hooks must be called in the same order on every render, unconditionally at the top level.
- **Observed:** Hooks (`useState` for `hasAnimated`/`skipAnimation`, `useReduceMotion` for `rm`) were declared after early `return` statements (loading check and error check). On renders where the early return triggered, those hooks didn't execute, causing "Rendered more hooks than during the previous render" error and crash.
- **Reproduction:** Navigate to an interview results page — the component crashes with a hook order violation error.
- **Root cause:** Hooks were placed after conditional early returns instead of at the top of the component.
- **Fix:** Moved all three hooks (`skipKey`, `hasAnimated`, `skipAnimation`, `rm`) to before the early return statements, immediately after the data-loading `useEffect`.
- **Test evidence:** Build passes, 30/30 client tests pass, 22/22 server tests pass. No React warnings in console.
- **Status:** FIXED

---

## Summary

| Severity | Count |
|---|---|
| BLOCKER | 0 |
| CRITICAL | 0 |
| HIGH | 0 (AIMI-008, AIMI-009, AIMI-010, AIMI-013 fixed) |
| MEDIUM | 0 (AIMI-001, AIMI-002, AIMI-011, AIMI-012 fixed) |
| LOW | 1 (AIMI-006) |
| INFORMATIONAL | 1 (AIMI-007) |

**No BLOCKER, CRITICAL, HIGH, or MEDIUM issues remaining.**

