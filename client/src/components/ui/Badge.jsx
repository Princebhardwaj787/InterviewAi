import React from "react";

const Badge = ({ className, variant = "default", ...props }) => {
  const base = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";

  const variants = {
    default: "border-slate-700 bg-slate-800/80 text-slate-300",
    primary: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
    success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    error: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
    info: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  };

  return (
    <span className={`${base} ${variants[variant]} ${className ?? ""}`} {...props} />
  );
};

export { Badge };
export default Badge;
