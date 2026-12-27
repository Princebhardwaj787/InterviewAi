import React from "react";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

export const ScoreRing = ({ score, size = 88, stroke = 8, color = "#818cf8", className }) => {
  const rm = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [offset, setOffset] = useState(null);
  const pathRef = useRef(null);

  const percent = Math.min(10, Math.max(0, Number(score) || 0)) / 10;
  const r = (size - stroke * 2) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const targetOffset = circumference * (1 - percent);

  useEffect(() => {
    if (!pathRef.current) return;
    if (rm) {
      setOffset(targetOffset);
      return;
    }
    const start = offset ?? circumference;
    const startTime = performance.now();
    const duration = 0.9;
    const frame = (now) => {
      const elapsed = (now - startTime) / 1000;
      const p = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      setOffset(start + (targetOffset - start) * ease);
      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        setOffset(targetOffset);
      }
    };
    const id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [targetOffset, offset, rm, circumference]);

  return (
    <svg
      className={className ?? ""}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="#1e293b"
        strokeWidth={stroke}
        strokeLinecap="round"
      />
      <motion.path
        ref={pathRef}
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 1 1 ${cx + r} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset ?? circumference}
        transition={{ duration: 0.01 }}
      />
    </svg>
  );
};

export default ScoreRing;
