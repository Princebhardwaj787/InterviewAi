/**
 * InterviewAI - InterviewOrb.
 *
 * Calm, state-reactive AI interviewer visual for the interview room.
 * Built with CSS + SVG (low cost, always works). Provides a no-WebGL,
 * reduced-motion, and low-power-safe visual by design.
 *
 * States (all map to real application state passed via `status`):
 *   idle        - slow low-amplitude breathing
 *   listening   - gentle pulse/expand while microphone is open
 *   thinking    - controlled internal swirl/pulse while a request is pending
 *   error       - static understandable state (no animation)
 *
 * Props:
 *   status   - 'idle' | 'listening' | 'thinking' | 'error' | 'complete'
 *   size     - 'sm' | 'md' | 'lg' (default: 'md')
 *   className - extra classes
 */
import React from "react";
import { motion, useReducedMotion } from "framer-motion";

const SIZE = {
  sm: "w-20 h-20",
  md: "w-24 h-24",
  lg: "w-32 h-32",
};

const STATUS_COLOR = {
  idle: "text-indigo-400 shadow-indigo-500/25",
  listening: "text-emerald-400 shadow-emerald-500/35",
  thinking: "text-amber-400 shadow-amber-500/35",
  error: "text-rose-400 shadow-rose-500/35",
  complete: "text-slate-500 shadow-slate-700/20",
};

export const InterviewOrb = ({
  status = "idle",
  size = "md",
  className,
}) => {
  const rm = useReducedMotion();

  const isActive = status === "listening" || status === "thinking";
  const colorClass = STATUS_COLOR[status] ?? STATUS_COLOR.idle;

  return (
    <div
      className={`relative flex items-center justify-center ${SIZE[size]} ${className ?? ""}`}
      aria-label={`Interviewer ${status}`}
      aria-busy={isActive}
    >
      {/* Outer ambient glow (transform + opacity only) */}
      <div
        className={`absolute inset-0 rounded-full bg-current opacity-20 blur-3xl ${colorClass}`}
        style={{
          opacity: rm ? 0.1 : isActive ? 0.35 : 0.2,
          transform: rm
            ? "scale(1)"
            : isActive
            ? "scale(1.05)"
            : "scale(1)",
        }}
      />

      {/* Breathing ring */}
      <motion.div
        className="absolute inset-0 rounded-full border-2 border-current opacity-40"
        animate={
          rm
            ? {}
            : {
                scale: [1, 1.12, 1],
                opacity: [0.4, 0.6, 0.4],
              }
        }
        transition={{
          duration: status === "idle" ? 4 : 2.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Listening pulse ring */}
      <motion.div
        className="absolute inset-0 rounded-full border border-current opacity-30"
        animate={
          rm || status !== "listening"
            ? {}
            : { scale: [1, 1.35, 1], opacity: [0.5, 0, 0.5] }
        }
        transition={{
          duration: 2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      />

      {/* Thinking swirl dots */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none"
        style={{ opacity: status === "thinking" ? 1 : 0 }}
      >
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-current"
            style={{
              width: "8px",
              height: "8px",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
            }}
            animate={
              rm || status !== "thinking"
                ? {}
                : {
                    x: Math.cos((i * 2 * Math.PI) / 3) * 14,
                    y: Math.sin((i * 2 * Math.PI) / 3) * 14,
                    opacity: [0.4, 1, 0.4],
                  }
            }
            transition={{
              duration: 2.5,
              repeat: Infinity,
              ease: "linear",
              delay: i * 0.15,
            }}
          />
        ))}
      </div>

      {/* Center mark */}
      <div className="relative z-10 flex h-full w-full items-center justify-center">
        <div
          className={`rounded-full bg-current ${colorClass} shadow-sm`}
          style={{
            width: size === "sm" ? "10px" : size === "md" ? "14px" : "18px",
            height: size === "sm" ? "10px" : size === "md" ? "14px" : "18px",
            opacity: rm || status === "error" ? 0.6 : 0.9,
          }}
        />
      </div>
    </div>
  );
};

export default InterviewOrb;
