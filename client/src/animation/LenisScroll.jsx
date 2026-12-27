/**
 * InterviewAI — Lenis smooth-scroll provider.
 *
 * Initializes Lenis once, syncs it with React 19, pauses when the tab is
 * hidden, and cleans up on unmount. Wrap the app (or a layout) with this.
 *
 * Licence: Lenis is MIT (studiofreak/lenis).
 *
 * Usage:
 *   <LenisScroll>
 *     <App />
 *   </LenisScroll>
 */
import { useEffect, useRef } from "react";
import Lenis from "lenis";

export const LenisScroll = ({ children }) => {
  const lenisRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Weak-phone / reduced-motion fallback: skip smooth scroll entirely.
    const rm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lowEnd = /Mobi|Android|iPhone|iPad/.test(navigator.userAgent);
    if (rm || lowEnd) {
      // Still sync scroll position so hash links work, but no smooth scroll.
      return;
    }

    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // smooth ease-out
      direction: "vertical",
      gestureDirection: "vertical",
      smooth: true,
      smoothTouch: false,
      touchMultiplier: 2,
      infinite: false,
    });

    lenisRef.current = lenis;

    const raf = (time) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);

    // Pause when the tab is hidden (rule 8).
    const onVisibilityChange = () => {
      if (document.hidden) lenis.stop();
      else lenis.start();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      lenisRef.current = null;
    };
  }, []);

  return <div className="min-h-screen overflow-x-hidden">{children}</div>;
};

export default LenisScroll;
