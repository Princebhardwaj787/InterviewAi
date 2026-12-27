/**
 * InterviewAI - ReducedMotion wrapper.
 *
 * Wraps any Motion component tree and collapses animation to a simple
 * opacity fade when the user prefers reduced motion.
 *
 * Usage:
 *   <ReducedMotion>
 *     <MyAnimatedComponent />
 *   </ReducedMotion>
 */
import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { prefersReducedMotion } from "./motion-config.js";

export const ReducedMotion = ({ children }) => {
  const rm = useReducedMotion();

  // If the OS/browser requests reduced motion, force everything still.
  const disabled = rm || prefersReducedMotion();

  const wrapperProps = useMemo(() => {
    if (disabled) {
      return {
        initial: false,
        animate: { opacity: 1 },
        transition: { duration: 0.01 },
      };
    }
    return { initial: false, animate: {} };
  }, [disabled]);

  return <motion.div {...wrapperProps} className="inherit">{children}</motion.div>;
};

export default ReducedMotion;
