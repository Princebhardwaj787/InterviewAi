/**
 * InterviewAI - SectionReveal.
 *
 * IntersectionObserver-driven reveal for any element. Uses framer-motion
 * `whileInView` so layout and exit are handled by Motion, never fighting
 * with GSAP/Lenis on the same property.
 *
 * Variants respect prefers-reduced-motion (collapses to opacity-only fade).
 *
 * Props:
 *   variant  - "fade" | "slide-up" | "scale" | "stagger" (default: "fade")
 *   level    - MOTION_LEVEL.HERO | STANDARD | SUBTLE (default: STANDARD)
 *   once     - only animate the first time it enters viewport (default: true)
 *   delay    - start delay in seconds (default: 0)
 *   children - the content to reveal
 */
import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE, DURATION, MOTION_LEVEL, reducedVariants } from "./motion-config.js";

const variantsByLevel = {
  [MOTION_LEVEL.HERO]: {
    hidden: { opacity: 0, y: 40, filter: "blur(12px)", scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      filter: "blur(0px)",
      scale: 1,
      transition: {
        duration: DURATION.hero,
        ease: EASE.elastic,
      },
    },
  },
  [MOTION_LEVEL.STANDARD]: {
    hidden: { opacity: 0, y: 24, scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: DURATION.standard,
        ease: EASE.gentle,
      },
    },
  },
  [MOTION_LEVEL.SUBTLE]: {
    hidden: { opacity: 0, y: 10 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: DURATION.fast,
        ease: EASE.out,
      },
    },
  },
};

const variantGroups = {
  fade: (level) => variantsByLevel[level],
  "slide-up": (level) => ({
    ...variantsByLevel[level],
    hidden: { ...variantsByLevel[level].hidden, y: variantsByLevel[level].hidden.y + 10 },
  }),
  scale: (level) => ({
    ...variantsByLevel[level],
    hidden: { ...variantsByLevel[level].hidden, scale: 0.92 },
  }),
  stagger: (level) => variantsByLevel[level],
};

export const SectionReveal = ({
  variant = "fade",
  level = MOTION_LEVEL.STANDARD,
  once = true,
  delay = 0,
  children,
  className,
  ...props
}) => {
  const rm = useReducedMotion();
  const resolved = useMemo(() => {
    const base = variantGroups[variant](level);
    return rm ? reducedVariants(base) : base;
  }, [variant, level, rm]);

  return (
    <motion.div
      {...props}
      className={className}
      variants={resolved}
      initial="hidden"
      animate="visible"
      whileInView={{ ...(rm ? { opacity: 1 } : { y: 0, opacity: 1 }), transition: { duration: 0.01 } }}
      viewport={{ once }}
      style={{ transitionDelay: rm ? 0 : delay }}
    >
      {children}
    </motion.div>
  );
};

export default SectionReveal;
