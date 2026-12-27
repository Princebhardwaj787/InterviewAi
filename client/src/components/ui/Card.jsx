import React from "react";

const Card = ({ className, children, hover = false, ...props }) => {
  const base = "rounded-2xl border border-slate-800 bg-slate-900/70 p-6";
  const hoverStyles = hover
    ? "transition-all duration-200 hover:border-slate-700 hover:bg-slate-900/80"
    : "";

  return (
    <div className={`${base} ${hoverStyles} ${className ?? ""}`} {...props}>
      {children}
    </div>
  );
};

export { Card };
export default Card;
