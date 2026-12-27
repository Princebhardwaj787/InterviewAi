/**
 * InterviewAI - GlowBorder.
 *
 * Decorative wrapper with a coloured border and subtle outer glow that
 * brightens on hover. Uses transform + opacity only for the inner glow
 * ring; disabled entirely under reduced motion or touch.
 *
 * Props:
 *   color     - glow colour key: indigo | violet | emerald | rose (default: indigo)
 *   children  - content to wrap
 *   className - extra classes
 *   ...props  - passed to the container div
 */
import { forwardRef } from "react";
import { motion } from "framer-motion";
import { useReduceMotion } from "../../animation/useReduceMotion.js";

const BORDER = {
  indigo: "border border-indigo-500/30 shadow-[0_0_20px_rgba(99,102,241,0.12)]",
  violet: "border border-violet-500/30 shadow-[0_0_20px_rgba(139,92,246,0.12)]",
  emerald: "border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.12)]",
  rose: "border border-rose-500/30 shadow-[0_0_20px_rgba(244,63,94,0.12)]",
};

export const GlowBorder = forwardRef(
  ({ color = "indigo", children, className, ...props }, ref) => {
    const rm = useReduceMotion().reduced;

    return (
      <div
        ref={ref}
        className={`relative rounded-xl overflow-hidden ${BORDER[color] ?? BORDER.indigo} bg-slate-900/60 ${className ?? ""}`}
        {...props}
      >
        <motion.div
          className="absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 pointer-events-none"
          whileHover={
            rm
              ? {}
              : { opacity: 0.5, transition: { duration: 0.3, ease: "easeOut" } }
          }
        >
          <div className="inset-0 rounded-xl border border-indigo-400/40" />
        </motion.div>
        {children}
      </div>
    );
  }
);

GlowBorder.displayName = "GlowBorder";

export { GlowBorder };
export default GlowBorder;
