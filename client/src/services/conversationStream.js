import { TOKEN_KEY } from "./api.js";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const parseSseBlock = (block) => {
  let type = "message";
  const dataLines = [];

  for (const rawLine of block.split("\n")) {
    const line = rawLine.trimEnd();

    if (line.startsWith("event:")) {
      type = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;

  try {
    return { type, data: JSON.parse(dataLines.join("\n")) };
  } catch {
    return null;
  }
};

export const streamConversationMessage = async ({
  conversationId,
  message,
  signal,
  onDelta,
  onDone,
}) => {
  const token = localStorage.getItem(TOKEN_KEY);

  const response = await fetch(
    `${API_BASE_URL}/conversations/${conversationId}/message`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ message }),
      signal,
    }
  );

  if (!response.ok) {
    let errorMessage = "Could not send your message. Please try again.";
    try {
      const data = await response.json();
      if (data?.message) errorMessage = data.message;
    } catch {
      // Keep the default message if the body is not JSON.
    }
    throw new Error(errorMessage);
  }

  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("text/event-stream") || !response.body) {
    const data = await response.json();
    const payload = data?.data ?? {};
    if (payload.message) {
      onDone?.({ message: payload.message, state: payload.state });
    }
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let doneReceived = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() || "";

    for (const block of blocks) {
      const event = parseSseBlock(block);
      if (!event) continue;

      if (event.type === "delta" && event.data?.text) {
        onDelta?.(event.data.text);
      } else if (event.type === "done") {
        doneReceived = true;
        onDone?.(event.data ?? {});
      } else if (event.type === "error") {
        throw new Error(event.data?.message || "Streaming failed. Please retry.");
      }
    }
  }

  if (!doneReceived) {
    throw new Error("The reply stream ended early. Please retry.");
  }
};
