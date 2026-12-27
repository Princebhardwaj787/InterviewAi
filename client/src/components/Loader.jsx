import React from "react";

const Loader = ({ label = "Loading...", fullScreen = false }) => {
  const wrapperClass = fullScreen
    ? "flex min-h-[calc(100vh-4rem)] w-full flex-col items-center justify-center gap-3 px-4"
    : "flex items-center justify-center gap-2.5";

  return (
    <div className={wrapperClass} role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-indigo-500" />
      {label && <p className="text-sm text-slate-400">{label}</p>}
    </div>
  );
};

export { Loader };
export default Loader;
