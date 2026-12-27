const STYLES = {
  error: "border-rose-500/30 bg-rose-500/10 text-rose-300",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  info: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-300",
};

const Alert = ({ type = "error", message, onClose }) => {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
        STYLES[type] || STYLES.error
      }`}
    >
      <p className="leading-relaxed">{message}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
          className="shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      )}
    </div>
  );
};

export { Alert };
export default Alert;
