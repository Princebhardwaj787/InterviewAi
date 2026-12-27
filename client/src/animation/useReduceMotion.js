/**
 * InterviewAI - useReduceMotion hook.
 *
 * Combines the OS prefers-reduced-motion media query with an in-app
 * "Reduce Effects" setting persisted to localStorage. Returns whether
 * motion should be reduced and a setter to toggle the in-app preference.
 *
 * The preference key is namespaced to avoid collisions with other apps.
 *
 * Usage:
 *   const { reduced, setReduced } = useReduceMotion();
 */
import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "interviewai_reduce_effects";

export function useReduceMotion() {
  const [inApp, setInApp] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return false;
      return raw === "true";
    } catch {
      return false;
    }
  });

  const [os, setOs] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const reduced = inApp || os;

  const setReduced = useCallback(
    (next) => {
      const value = Boolean(next);
      setInApp(value);
      try {
        localStorage.setItem(STORAGE_KEY, String(value));
      } catch {
        // localStorage may be unavailable in private mode; ignore.
      }
    },
    []
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (event) => setOs(event.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return { reduced, setReduced };
}

export default useReduceMotion;
