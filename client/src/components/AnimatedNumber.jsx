/**
 * InterviewAI - AnimatedNumber.
 *
 * Counts up to a real value passed via `target`. Never fabricates: when the
 * value hasn't arrived yet it shows 0 (or a placeholder) and only counts up
 * once `target` is a real number from the API. Respects reduced motion
 * (jumps straight to target).
 *
 * Props:
 *   target        - real number to count up to
 *   format        - optional formatter (value) => string
 *   duration      - count-up duration in seconds (default: 0.8)
 *   className     - extra classes
 *   ...props      - passed to the motion.span
 */
import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

export const AnimatedNumber = ({
  target,
  format = (v) => v.toFixed(1),
  duration = 0.8,
  className,
  ...props
}) => {
  const rm = useReducedMotion();
  const [display, setDisplay] = useState(0);
  const [hasTarget, setHasTarget] = useState(typeof target === "number");

  useEffect(() => {
    const t = typeof target === "number";
    setHasTarget(t);
    if (!t) {
      setDisplay(0);
      return;
    }
    if (rm) {
      setDisplay(target);
      return;
    }
    let start = display;
    const startTime = performance.now();
    const frame = (now) => {
      const elapsed = (now - startTime) / 1000;
      const p = Math.min(elapsed / duration, 1);
      // ease out cubic
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplay(start + (target - start) * ease);
      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        setDisplay(target);
      }
    };
    const id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [target, duration, rm, display]);

  return (
    <motion.span
      className={className ?? ""}
      animate={{ opacity: hasTarget ? 1 : 0.6 }}
      transition={{ duration: 0.2 }}
      {...props}
    >
      {format(display)}
    </motion.span>
  );
};

export default AnimatedNumber;
