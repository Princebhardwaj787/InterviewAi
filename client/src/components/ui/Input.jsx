import React from "react";
import { forwardRef } from "react";

const Input = forwardRef(({ className, error, ...props }, ref) => {
  const base = "w-full rounded-lg border bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-950";

  const errorStyles = error
    ? "border-rose-500/70 focus:border-rose-500 focus:ring-rose-500/30"
    : "border-slate-700 focus:border-indigo-500 focus:ring-indigo-500/30";

  return (
    <input
      ref={ref}
      className={`${base} ${errorStyles} ${className ?? ""}`}
      {...props}
    />
  );
});

Input.displayName = "Input";

export { Input };
export default Input;
