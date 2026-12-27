/**
 * InterviewAI - unified animation configuration.
 *
 * Central place for every easing, duration and variant used across the site.
 * Keeping these here means one change ripples everywhere and keeps all
 * libraries (Motion, GSAP, CSS) consistent.
 */

// Easings (premium, award-site feel)
export const EASE = {
  gentle: [0.23, 1, 0.32, 1],
  snappy: [0.4, 0, 0.2, 1],
  bounce: [0.34, 1.56, 0.64, 1],
  elastic: [0.68, -0.55, 0.27, 1.55],
  out: [0.25, 0.1, 0.25, 1],
  inOut: [0.76, 0, 0.24, 1],
};

// Durations (seconds)
export const DURATION = {
  instant: 0.15,
  fast: 0.3,
  standard: 0.5,
  slow: 0.8,
  hero: 1.0,
};

// Motion levels
// HERO : one big moment per screen (hero headlines, main reveals)
// STANDARD : cards, modals, pages, sections
// SUBTLE : everything else (badges, chips, small icons, list items)
export const MOTION_LEVEL = {
  HERO: "hero",
  STANDARD: "standard",
  SUBTLE: "subtle",
};

// prefers-reduced-motion guard
// Returns true when the user asked for reduced motion (OS media query only;
// use useReduceMotion() to also account for the in-app "Reduce Effects" setting).
export const prefersReducedMotion = () => {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

// Returns Motion variants that respect reduced motion.
// When reduced is true, everything collapses to a simple opacity fade
// (no translate/scale/3D), and durations drop to ~0.01s.
//
// `reduced` defaults to the OS prefers-reduced-motion query. Pass the value
// from useReduceMotion().reduced to also honour the in-app "Reduce Effects"
export const reducedVariants = (variants, reduced = prefersReducedMotion()) => {
  if (reduced) {
    const reducedMap = {};
    Object.entries(variants).forEach(([key, variant]) => {
      reducedMap[key] = {
        ...variant,
        opacity: variant.opacity ?? 1,
        x: 0,
        y: 0,
        z: 0,
        scale: 1,
        rotate: 0,
        transition: { duration: 0.01 },
      };
    });
    return reducedMap;
  }
  return variants;
};

export default {
  EASE,
  DURATION,
  MOTION_LEVEL,
  prefersReducedMotion,
  reducedVariants,
};
