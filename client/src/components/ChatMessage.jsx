const ChatMessage = ({ message }) => {
  const isInterviewer = message.role === "interviewer";

  if (message.streaming && !message.content) {
    return null;
  }

  return (
    <div className={`flex ${isInterviewer ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
          isInterviewer
            ? "border border-slate-800 bg-slate-900 text-slate-200"
            : "bg-indigo-600 text-white shadow-lg shadow-indigo-500/15"
        }`}
      >
        <p
          className={`mb-1 text-[10px] font-semibold uppercase tracking-wider ${
            isInterviewer ? "text-indigo-300" : "text-indigo-200"
          }`}
        >
          {isInterviewer ? "Interviewer" : "You"}
        </p>
        <p className="whitespace-pre-wrap">
          {message.content}
          {message.streaming && (
            <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-300 align-middle" />
          )}
        </p>
      </div>
    </div>
  );
};

export { ChatMessage };
export default ChatMessage;
