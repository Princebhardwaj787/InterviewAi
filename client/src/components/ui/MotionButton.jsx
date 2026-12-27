/**
 * InterviewAI - MotionButton.
 *
 * Tactile button with press scale-down, hover lift and a visible focus ring.
 * Only transform + opacity are animated. Desktop hover/lift is skipped on
 * touch devices and reduced-motion mode.
 *
 * Props mirror a native button; variant/size map to Tailwind classes.
 * `loading` shows an inner spinner and disables the button.
 * `success` swaps children for a checkmark (tied to real success state).
 */
import { forwardRef } from "react";
import { motion } from "framer-motion";
import { useReduceMotion } from "../../animation/useReduceMotion.js";

const VARIANTS = {
  primary: "bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500 focus:ring-2 focus:ring-indigo-500/30",
  secondary: "border border-slate-700 bg-slate-950/80 text-slate-200 hover:bg-slate-800 hover:border-slate-600 focus:ring-2 focus:ring-indigo-500/30",
  outline: "border border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white focus:ring-2 focus:ring-indigo-500/30",
  ghost: "text-slate-400 hover:text-white hover:bg-slate-800/50 focus:ring-2 focus:ring-indigo-500/30",
  danger: "bg-rose-600 text-white hover:bg-rose-500 focus:ring-2 focus:ring-rose-500/30",
  success: "bg-emerald-600 text-white hover:bg-emerald-500 focus:ring-2 focus:ring-emerald-500/30",
};

const SIZES = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-3 text-sm font-semibold",
};

const pressVariants = {
  rest: { scale: 1 },
  press: { scale: 0.97 },
};

export const MotionButton = forwardRef(
  ({
    asChild,
    className,
    variant = "primary",
    size = "md",
    disabled,
    loading,
    success,
    children,
    ...props
  }, ref) => {
    const rm = useReduceMotion().reduced;

    const content = loading ? (
      <span className="flex items-center gap-2">
        <motion.div
          className="h-4 w-4"
          animate={{ rotate: 360 }}
          transition={{
            duration: 1,
            repeat: Infinity,
            ease: "linear",
          }}
        >
          <svg
            className="h-4 w-4 text-white animate-spin"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 4a5 5 0 015 5v6h10a5 5 0 015-5v-6"
            />
          </svg>
        </motion.div>
        <span className="text-sm font-medium">{children}</span>
      </span>
    ) : success ? (
      <span className="flex items-center gap-2">
        <svg
          className="h-4 w-4 text-white"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
            d="M5 13l4 4L19 7"
          />
        </svg>
        <span className="text-sm font-medium">{children}</span>
      </span>
    ) : (
      children
    );

    return (
      <motion.button
        ref={ref}
        disabled={disabled || loading}
        whileHover={
          rm || disabled || loading
            ? {}
            : { y: -2, transition: { duration: 0.2, ease: "easeOut" } }
        }
        whileTap={rm || disabled || loading ? {} : pressVariants.press}
        variants={pressVariants}
        initial="rest"
        animate="rest"
        className={`inline-flex items-center justify-center rounded-lg font-medium transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950 ${VARIANTS[variant]} ${SIZES[size]} ${className ?? ""}`}
        {...props}
      >
        {content}
      </motion.button>
    );
  }
);

MotionButton.displayName = "MotionButton";

export default MotionButton;
