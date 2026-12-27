import React from "react";
import { forwardRef } from "react";

const Button = forwardRef(({ className, variant = "primary", size = "md", disabled, asChild, ...props }, ref) => {
  const base = "inline-flex items-center justify-center rounded-lg font-medium transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950";

  const variants = {
    primary: "bg-indigo-600 text-white shadow-sm shadow-indigo-500/20 hover:bg-indigo-500 hover:shadow-indigo-500/30 focus:ring-2 focus:ring-indigo-500/30",
    secondary: "border border-slate-700 bg-slate-950/80 text-slate-200 hover:bg-slate-800 hover:border-slate-600 focus:ring-2 focus:ring-indigo-500/30",
    outline: "border border-slate-700 bg-transparent text-slate-300 hover:bg-slate-800/50 hover:text-white focus:ring-2 focus:ring-indigo-500/30",
    ghost: "text-slate-400 hover:text-white hover:bg-slate-800/50 focus:ring-2 focus:ring-indigo-500/30",
    danger: "bg-rose-600 text-white hover:bg-rose-500 focus:ring-2 focus:ring-rose-500/30",
    success: "bg-emerald-600 text-white hover:bg-emerald-500 focus:ring-2 focus:ring-emerald-500/30",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-sm font-semibold",
  };

  return (
    <button
      ref={ref}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className ?? ""}`}
      {...props}
    />
  );
});

Button.displayName = "Button";

export { Button };
export default Button;
