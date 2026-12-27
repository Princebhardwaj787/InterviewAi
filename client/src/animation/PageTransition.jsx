/**
 * InterviewAI — PageTransition.
 *
 * Wraps route changes with Motion AnimatePresence so entering and exiting
 * pages fade/slide smoothly. Only transform + opacity are animated.
 *
 * Transitions are concurrent (no `mode="wait"`), so the entering page mounts
 * immediately and its data loading is never blocked by the exiting page's
 * animation. Durations are short (~0.3s). Under reduced motion, transitions
 * collapse to an instant swap.
 *
 * Licence: framer-motion is MIT (framer/motion).
 *
 * Usage:
 *   <PageTransition>
 *     <Routes>...</Routes>
 *   </PageTransition>
 */
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation } from "react-router-dom";
import { DURATION, EASE } from "./motion-config.js";

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
};

export const PageTransition = ({ children }) => {
  const location = useLocation();
  const rm = useReducedMotion();

  return (
    <AnimatePresence>
      <motion.div
        key={location.key}
        initial={rm ? "animate" : "initial"}
        variants={pageVariants}
        animate="animate"
        exit="exit"
        transition={{
          duration: rm ? 0.01 : 0.3,
          ease: EASE.gentle,
        }}
        className="min-h-screen"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

export default PageTransition;
