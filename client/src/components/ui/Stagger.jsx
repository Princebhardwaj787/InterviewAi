/**
 * InterviewAI - Stagger.
 *
 * Staggered entrance for a list of children using framer-motion
 * staggerChildren. Respects reduced motion (collapses to a simple opacity
 * fade with no stagger delay).
 *
 * Props:
 *   children  - React nodes to stagger (each wrapped in a motion.div)
 *   level     - MOTION_LEVEL.HERO | STANDARD | SUBTLE (default: STANDARD)
 *   once      - animate only on first mount (default: true)
 *   spacing   - stagger interval in seconds (default: 0.06)
 *   delay     - start delay for the whole group in seconds (default: 0)
 *   className - extra class for the container
 *   ...props  - passed to the container motion.div
 */
import React, { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE, DURATION, MOTION_LEVEL, reducedVariants } from "../../animation/motion-config.js";
import { useReduceMotion } from "../../animation/useReduceMotion.js";

export const Stagger = ({
  children,
  level = MOTION_LEVEL.STANDARD,
  once = true,
  spacing = 0.06,
  delay = 0,
  className,
  ...props
}) => {
  const rm = useReduceMotion().reduced;
  const container = useMemo(
    () => ({
      hidden: { opacity: 0 },
      visible: {
        opacity: 1,
        transition: {
          delayChildren: rm ? 0 : delay,
          staggerChildren: rm ? 0 : spacing,
        },
      },
    }),
    [rm, delay, spacing]
  );

  const item = useMemo(
    () =>
      reducedVariants(
        {
          hidden: { opacity: 0, y: 10 },
          visible: {
            opacity: 1,
            y: 0,
            transition: { duration: DURATION.fast, ease: EASE.out },
          },
        },
        rm
      ),
    [rm]
  );

  const list = useMemo(() => {
    const items = [];
    React.Children.forEach(children, (child) => {
      if (child == null) return;
      items.push(child);
    });
    return items;
  }, [children]);

  return (
    <motion.div
      {...props}
      className={className}
      initial="hidden"
      animate="visible"
      variants={container}
      transition={{ duration: DURATION.standard, ease: EASE.gentle }}
    >
      {list.map((child, index) => (
        <motion.div
          key={child.key ?? index}
          variants={item}
          initial="hidden"
          animate="visible"
          transition={{ once }}
          className="inherit"
        >
          {child}
        </motion.div>
      ))}
    </motion.div>
  );
};

export default Stagger;
