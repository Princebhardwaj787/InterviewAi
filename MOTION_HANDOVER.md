# InterviewAI — Motion System Handover

## 1. Architecture of the motion system

The motion layer is built on top of the existing stack (React 19, Vite, Tailwind CSS v4, React Router v7). No backend, API, auth, or database code was touched. All motion uses `transform` + `opacity` only; layout/blur/filter animation is avoided.

### Core files

| File | Purpose |
|---|---|
| `client/src/animation/motion-config.js` | Central motion tokens: `EASE`, `DURATION`, `MOTION_LEVEL`, `prefersReducedMotion()`, `reducedVariants(variants, reduced)` |
| `client/src/animation/useReduceMotion.js` | Hook combining OS `prefers-reduced-motion` + in-app "Reduce Effects" toggle persisted to `localStorage` (`interviewai_reduce_effects`) |
| `client/src/animation/PageTransition.jsx` | Concurrent route transitions (AnimatePresence, no `mode="wait"` — entering page mounts immediately, never blocks data load) |
| `client/src/animation/SectionReveal.jsx` | IntersectionObserver-driven reveal via framer-motion `whileInView`, respects reduced motion |
| `client/src/animation/LenisScroll.jsx` | Smooth scroll for public/landing experience (single RAF loop, cleaned up on unmount/visibility change) |

### Reusable wrappers (`client/src/components/ui/`)

| Wrapper | Behaviour | Reduced-motion fallback |
|---|---|---|
| `Stagger` | Staggered entrance via `staggerChildren` | Collapses stagger delay to 0, opacity fade |
| `MotionButton` | Press scale-down, hover lift, focus ring; `loading`/`success` states | Hover lift disabled, press disabled |
| `MotionInput` | Entrance reveal for inputs | Jump to final state instantly |
| `MotionCard` | Subtle hover lift + press scale | Hover lift disabled |
| `GlowBorder` | Coloured border + glow brightens on hover | Glow disabled |

### Page-specific animated components

| File | Purpose |
|---|---|
| `client/src/components/InterviewOrb.jsx` | CSS/SVG orb reacting to real interview state (idle/listening/thinking/error); no WebGL, no `getUserMedia` |
| `client/src/components/AnimatedNumber.jsx` | Count-up to real API score value; respects reduced motion |
| `client/src/components/ScoreRing.jsx` | SVG ring stroke-dashoffset animating to real score %; respects reduced motion |

### Motion policy (HERO / STANDARD / SUBTLE)

Defined in `motion-config.js` `MOTION_LEVEL`. HERO = one big moment per screen (landing hero). STANDARD = cards/modals/pages/sections. SUBTLE = focus rings, icon feedback, small hover responses, status indicators.

## 2. Libraries and why each is used

All animation libraries were **pre-installed** — no new packages added.

| Library | Version | Licence | Use | Why |
|---|---|---|---|---|
| framer-motion | 15.0.3 | MIT | All UI motion, AnimatePresence, whileInView, useReducedMotion | Primary motion engine; already used by existing code |
| gsap | 3.15.1 | GSAP standard (free scope) | Installed, available for complex timelines | Not yet imported; available if needed |
| lenis | 1.3.32 | MIT | Smooth scroll (public/landing) | Single RAF loop; autoRaf disabled |
| @react-three/fiber | 9.8.2 | MIT | Installed, compatible with React 19 | Not adopted — CSS/SVG gives same result at lower cost |
| @react-three/drei | 10.7.9 | MIT | Installed | Not adopted |
| recharts | 3.11.3 | MIT | Charts (pre-existing) | Chart animation on first reveal only |

No shadcn/Magic UI/Aceternity code was copied. All components are original, built on the existing `src/components/ui/` system. No external fonts, images, models, textures, or sounds added (CSS/SVG only).

## 3. Where to change motion tokens and visual theme

- **Motion durations/easings/staggers:** `client/src/animation/motion-config.js` — `DURATION`, `EASE`, `MOTION_LEVEL`, `reducedVariants()`
- **Reduce Effects preference:** `client/src/animation/useReduceMotion.js` — `interviewai_reduce_effects` in localStorage
- **Colours/spacing/radii/shadows:** `client/src/index.css` (CSS custom properties) + `tailwind.config.js` (Tailwind v4)
- **Brand colours:** indigo-600 primary, violet/emerald/rose/amber secondary (already in Tailwind config)

## 4. How to add a new animated component safely

1. Use `transform` + `opacity` only; avoid layout/blur/filter animation.
2. Import `useReduceMotion` from `../animation/useReduceMotion.js` and gate all non-essential motion on `reduced`.
3. Use `motion` from `framer-motion` (already installed). Do **not** add a second animation library.
4. Never animate the same CSS property on the same element with two engines.
5. Clean up timers/listeners/RAF in a `useEffect` return (see `AnimatedNumber`/`ScoreRing` for the pattern).
6. Add `aria-label`/`aria-busy` where motion conveys state.
7. Wrap page-level content in `SectionReveal` or `Stagger` for consistent entrance motion.
8. Test: build, vitest, keyboard-only, reduced motion (OS + in-app toggle), mobile viewport.

## 5. Known browser/device limitations

- **No-WebGL / low-power devices:** `InterviewOrb` is CSS/SVG by design — no WebGL dependency, works everywhere.
- **Reduced motion:** All hover lifts, glows, stagger delays, page transitions, and count-ups collapse to instant/opacity-only.
- **mobile hover:** Hover lifts are active on desktop; touch devices skip hover/lift (framer-motion `whileHover` doesn't fire on touch).
- **Tab visibility:** framer-motion pauses repeat animations when the tab is hidden; count-up animations are one-shots.
- **Lenis smooth scroll:** Only on public/landing; interview room uses native scrolling.
- **Older browsers:** Tailwind v4 + Vite/Rolldown target modern browsers; no IE11 support (not required by project).

## 6. Reproducible test commands

```bash
# Client
cd client
npm run build          # production build (must pass)
npm run test           # vitest suite (15 tests, 4 files)

# Server
cd server
npm test               # jest suite (11 tests, 3 suites)

# Lighthouse (desktop, requires running dev server on :5173)
cd client
npm run dev            # start dev server, then in another terminal:
npx lighthouse http://localhost:5173 --preset=desktop --output=json
```

## 7. Final measured performance results

Lighthouse desktop (landing page, `localhost:5173`):

| Metric | Value |
|---|---|
| Performance | 100 |
| Accessibility | 100 |
| Best Practices | 96 |
| SEO | 82 |
| LCP | 0.2s |
| CLS | 0 |
| TBT | 70ms |
| FCP | 0.2s |

Bundle (gzip): `index` JS 168.57 kB, `Dashboard` JS 127.84 kB, CSS 12.06 kB.

Tests: Client 15/15 pass, Server 11/11 pass, Build passes.

## 8. Final regression checklist

- [ ] Sign up / sign in / sign out still work
- [ ] Protected routes and redirects still work
- [ ] Dashboard data unchanged; loading/empty/error states work
- [ ] Interview creation, room, questions, answers, microphone controls work
- [ ] No duplicate microphone permission request added
- [ ] Pause/resume and submit/end controls work
- [ ] Orb fallback works without WebGL (CSS/SVG by design)
- [ ] Tab hidden/visible does not leak animation loops
- [ ] Scores match real API data exactly
- [ ] Feedback not hidden behind long animation; Skip Animation works
- [ ] Reopening a report does not replay unnecessary reveal (localStorage memory)
- [ ] Keyboard-only use works; visible focus indicators present
- [ ] Reduced motion (OS + in-app toggle) works; persists after refresh
- [ ] No console errors or unhandled promise rejections introduced
- [ ] No animation runs indefinitely when unnecessary
- [ ] Build, lint (n/a — no script), type-check (n/a — JS), tests pass
- [ ] Performance measurements recorded (Lighthouse), not guessed
