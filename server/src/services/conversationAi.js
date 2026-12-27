import Question from "../models/Question.js";

const DEFAULT_MODEL = "gemini-2.5-flash";
const RECENT_MESSAGE_LIMIT = 12;
const SUMMARY_MAX_LENGTH = 700;

const getModel = () => process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

const withTimeoutSignal = (signal, ms) => {
  const timeout = AbortSignal.timeout(ms);
  if (!signal) return timeout;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([signal, timeout]);
  }
  return signal;
};

const stripCodeFences = (text) =>
  String(text || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

const extractJsonObject = (rawText) => {
  const cleaned = stripCodeFences(rawText);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model response");
  }

  return JSON.parse(cleaned.slice(start, end + 1));
};

const toStringArray = (value, limit = 6) => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string" || typeof item === "number")
    .map((item) => String(item).trim())
    .filter(Boolean)
    .slice(0, limit);
};

const clampScore = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(Math.min(10, Math.max(0, num)) * 10) / 10;
};

export const getBoundedContext = (messages = []) => {
  const list = Array.isArray(messages) ? messages : [];
  const recentMessages = list.slice(-RECENT_MESSAGE_LIMIT).map((message) => ({
    role: message.role,
    content: String(message.content || ""),
  }));

  const olderMessages = list.slice(
    0,
    Math.max(0, list.length - RECENT_MESSAGE_LIMIT)
  );

  let summary = "";
  if (olderMessages.length > 0) {
    summary = olderMessages
      .map((message) => {
        const label =
          message.role === "interviewer" ? "Interviewer" : "Candidate";
        const content = String(message.content || "")
          .replace(/\s+/g, " ")
          .slice(0, 120);
        return `${label}: ${content}`;
      })
      .join(" | ");

    if (summary.length > SUMMARY_MAX_LENGTH) {
      summary = summary.slice(summary.length - SUMMARY_MAX_LENGTH);
    }
  }

  return { summary, recentMessages };
};

const buildInterviewerPrompt = ({
  role,
  difficulty,
  company = null,
  turnType,
  questionNumber = 1,
  totalQuestions = 5,
  followUpsUsed = 0,
  maxFollowUps = 2,
  summary = "",
  messages = [],
}) => {
  const companyLine =
    company?.name
      ? `Company track: ${company.name}.${
          company.focusTopics?.length > 0
            ? ` Focus topics: ${company.focusTopics.join(", ")}.`
            : ""
        }`
      : "";

  const instructions = {
    opening:
      "Start the interview. Greet the candidate briefly and ask the first interview question. Keep it to 1-2 sentences.",
    "follow-up":
      "Ask one relevant follow-up about the candidate's last answer. Probe for a concrete example, depth, or trade-offs. Do not repeat an earlier question. Keep it to 1-2 sentences.",
    "next-question":
      "Briefly acknowledge the candidate's answer, then ask the next interview question. Do not repeat an earlier question. Keep it to 1-2 sentences.",
    closing:
      "All planned questions are complete. Thank the candidate and tell them to click End interview to see the report. Do not ask another question.",
  };

  const transcript = messages
    .map(
      (message) =>
        `${message.role === "interviewer" ? "Interviewer" : "Candidate"}: ${message.content}`
    )
    .join("\n");

  return [
    "You are a professional, friendly technical interviewer conducting a live mock interview.",
    `Candidate role: ${role}. Difficulty: ${difficulty}.`,
    companyLine,
    `Planned questions: ${totalQuestions}. Current question number: ${questionNumber} of ${totalQuestions}.`,
    `Follow-ups already asked for the current question: ${followUpsUsed} of ${maxFollowUps}.`,
    summary ? `Earlier conversation summary: ${summary}` : "",
    transcript ? `Recent conversation:\n${transcript}` : "",
    "",
    `Your task: ${instructions[turnType] || instructions["follow-up"]}`,
    "Write only the interviewer reply as plain text. No markdown, no bullet points, no labels, no quotes.",
  ]
    .filter(Boolean)
    .join("\n");
};

const callGeminiText = async (prompt, apiKey, model, signal = null) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7 },
    }),
    signal: withTimeoutSignal(signal, 25000),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned status ${response.status}`);
  }

  const data = await response.json();
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Empty response from Gemini API");
  }

  return text;
};

const streamGeminiText = async (prompt, apiKey, model, signal, onDelta) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7 },
    }),
    signal: withTimeoutSignal(signal, 30000),
  });

  if (!response.ok || !response.body) {
    throw new Error(`Gemini stream returned status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;

      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;

      let parsed;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue;
      }

      const delta = (parsed?.candidates?.[0]?.content?.parts || [])
        .map((part) => part.text || "")
        .join("");

      if (delta) {
        fullText += delta;
        if (onDelta) onDelta(delta);
      }
    }
  }

  return fullText.trim();
};

const FALLBACK_QUESTIONS = {
  frontend:
    "Tell me about a frontend project you are proud of and the key technical decisions you made.",
  backend:
    "Tell me about a backend service you built and how you handled reliability and data modeling.",
  fullstack:
    "Tell me about an end-to-end feature you built and how you connected the frontend, API, and database.",
  dsa: "Explain a data structure or algorithm you used to solve a real problem and why it was a good fit.",
  hr: "Tell me about yourself and why you are interested in this role.",
};

const FOLLOW_UP_QUESTIONS = [
  "Thanks. Can you go deeper into your last answer with a concrete example and the trade-offs you considered?",
  "How would you test or debug that in a real project, and what edge cases would you check?",
];

const pickBankQuestion = async ({ role, difficulty, askedTexts = [] }) => {
  const normalizedAsked = askedTexts.map((text) =>
    String(text || "").toLowerCase()
  );

  const pick = async (match) => {
    const docs = await Question.aggregate([
      { $match: match },
      { $sample: { size: 30 } },
    ]);

    return (
      docs.find((doc) => {
        const text = String(doc.text || "").toLowerCase();
        return !normalizedAsked.some((asked) => asked.includes(text));
      }) || null
    );
  };

  let doc = await pick({ role, difficulty });
  if (!doc) doc = await pick({ role });
  return doc?.text || null;
};

const buildMockInterviewerReply = async (params) => {
  const {
    role,
    difficulty,
    turnType,
    questionNumber = 1,
    totalQuestions = 5,
    followUpsUsed = 0,
    messages = [],
  } = params;

  if (turnType === "closing") {
    return "That covers all my planned questions. Thank you for your time. Click End interview to see your full report.";
  }

  if (turnType === "follow-up") {
    const index = Math.min(
      Math.max(0, followUpsUsed),
      FOLLOW_UP_QUESTIONS.length - 1
    );
    return FOLLOW_UP_QUESTIONS[index];
  }

  const askedTexts = messages
    .filter((message) => message.role === "interviewer")
    .map((message) => message.content);

  if (turnType === "opening") {
    const firstQuestion = await pickBankQuestion({
      role,
      difficulty,
      askedTexts: [],
    });
    const question =
      firstQuestion || FALLBACK_QUESTIONS[role] || FALLBACK_QUESTIONS.fullstack;
    return `Hello, I will be your interviewer today for this ${role} interview. Let's begin. ${question}`;
  }

  const nextQuestion = await pickBankQuestion({
    role,
    difficulty,
    askedTexts,
  });
  const question =
    nextQuestion ||
    `Question ${questionNumber} of ${totalQuestions}: ${
      FALLBACK_QUESTIONS[role] || FALLBACK_QUESTIONS.fullstack
    }`;

  return `Thanks for your answer. Let's move on. ${question}`;
};

export const generateInterviewerReply = async (params) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = getModel();

  if (apiKey) {
    const prompt = buildInterviewerPrompt(params);

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await callGeminiText(prompt, apiKey, model);
      } catch (error) {
        console.warn(
          `Gemini interviewer reply attempt ${attempt} failed: ${error.message}`
        );
      }
    }
  }

  return buildMockInterviewerReply(params);
};

export const streamInterviewerReply = async (
  params,
  { onDelta, signal } = {}
) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = getModel();
  const prompt = buildInterviewerPrompt(params);
  let streamedText = "";

  if (apiKey) {
    try {
      const text = await streamGeminiText(
        prompt,
        apiKey,
        model,
        signal,
        (delta) => {
          streamedText += delta;
          if (onDelta) onDelta(delta);
        }
      );

      if (text.trim()) return text.trim();
      throw new Error("Empty streamed reply from Gemini API");
    } catch (error) {
      if (signal?.aborted) throw error;

      console.warn(`Gemini conversation stream failed: ${error.message}`);

      if (streamedText.trim().length >= 20) {
        return streamedText.trim();
      }

      try {
        const fullText = await callGeminiText(prompt, apiKey, model, signal);
        if (fullText.trim()) {
          if (onDelta) onDelta(fullText.trim());
          return fullText.trim();
        }
        throw new Error("Empty non-streaming reply from Gemini API");
      } catch (fallbackError) {
        if (signal?.aborted) throw fallbackError;
        console.warn(
          `Gemini non-streaming fallback failed: ${fallbackError.message}`
        );
      }
    }
  }

  const mockReply = await buildMockInterviewerReply(params);
  if (onDelta) onDelta(mockReply);
  return mockReply;
};

const REPORT_SCHEMA =
  '{ "overallScore": number (0-10), "communicationScore": number (0-10), "strengths": [string], "improvements": [string], "hiringRecommendation": "Strong Hire" | "Hire" | "Lean Hire" | "No Hire", "summary": string }';

const buildReportPrompt = ({ role, difficulty, company, messages }) => {
  const transcript = (Array.isArray(messages) ? messages : [])
    .slice(-40)
    .map(
      (message) =>
        `${message.role === "interviewer" ? "Interviewer" : "Candidate"}: ${String(
          message.content || ""
        ).slice(0, 800)}`
    )
    .join("\n");

  return [
    "You are a strict, fair hiring manager reviewing a live mock interview transcript.",
    `Role: ${role}. Difficulty: ${difficulty}.${
      company?.name ? ` Company track: ${company.name}.` : ""
    }`,
    "Transcript:",
    transcript || "(no messages)",
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    REPORT_SCHEMA,
  ].join("\n");
};

const parseReport = (rawText) => {
  const parsed = extractJsonObject(rawText);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.overallScore !== "number" ||
    typeof parsed.communicationScore !== "number" ||
    !Array.isArray(parsed.strengths) ||
    !Array.isArray(parsed.improvements) ||
    typeof parsed.hiringRecommendation !== "string" ||
    !parsed.hiringRecommendation.trim()
  ) {
    throw new Error("Conversation report JSON failed schema validation");
  }

  return {
    overallScore: clampScore(parsed.overallScore),
    communicationScore: clampScore(parsed.communicationScore),
    strengths: toStringArray(parsed.strengths, 6),
    improvements: toStringArray(parsed.improvements, 6),
    hiringRecommendation: parsed.hiringRecommendation.trim().slice(0, 40),
    summary:
      typeof parsed.summary === "string" ? parsed.summary.trim().slice(0, 500) : "",
  };
};

const buildMockReport = ({ role, difficulty, messages = [] }) => {
  const candidateMessages = (Array.isArray(messages) ? messages : []).filter(
    (message) => message.role === "candidate" && String(message.content).trim()
  );
  const answerCount = candidateMessages.length;

  const totalWords = candidateMessages.reduce((sum, message) => {
    const words = String(message.content).trim().split(/\s+/).filter(Boolean);
    return sum + words.length;
  }, 0);
  const averageWords = answerCount > 0 ? totalWords / answerCount : 0;

  let overallScore = 0;
  if (answerCount > 0) {
    if (averageWords < 10) overallScore = 3.0;
    else if (averageWords < 25) overallScore = 5.0;
    else if (averageWords < 50) overallScore = 7.0;
    else overallScore = 8.3;
  }

  const communicationScore =
    answerCount === 0
      ? 0
      : clampScore(overallScore + (averageWords >= 20 ? 0.4 : -0.2));

  let hiringRecommendation = "No Hire";
  if (overallScore >= 8.5) hiringRecommendation = "Strong Hire";
  else if (overallScore >= 7) hiringRecommendation = "Hire";
  else if (overallScore >= 5.5) hiringRecommendation = "Lean Hire";

  const strengths = [];
  if (answerCount === 0) {
    strengths.push("Interview session was started successfully.");
  } else {
    if (answerCount >= 2) strengths.push("Engaged with multiple interview questions.");
    if (averageWords >= 40) {
      strengths.push("Provided detailed answers with good depth.");
    } else if (averageWords >= 15) {
      strengths.push("Communicated answers clearly enough to follow.");
    }
    if (answerCount >= 3) {
      strengths.push("Stayed engaged through follow-up questions.");
    }
  }

  const improvements = [];
  if (answerCount === 0) {
    improvements.push("Answer the interviewer's questions to get detailed feedback.");
  } else {
    if (averageWords < 25) {
      improvements.push("Give longer answers with a concrete example and clear structure.");
    }
    if (averageWords < 50) {
      improvements.push("Add measurable outcomes and trade-offs to each answer.");
    }
    improvements.push("State your reasoning step by step and mention edge cases.");
    improvements.push("Practice concise STAR-style answers for behavioral questions.");
  }

  return {
    overallScore: clampScore(overallScore),
    communicationScore,
    strengths: strengths.slice(0, 6),
    improvements: improvements.slice(0, 6),
    hiringRecommendation,
    summary: `Candidate sent ${answerCount} message(s) in a ${difficulty} ${role} interview. Average answer length: ${Math.round(
      averageWords
    )} words.`,
  };
};

export const generateConversationReport = async ({
  role,
  difficulty,
  company = null,
  messages = [],
}) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = getModel();

  if (apiKey) {
    const prompt = buildReportPrompt({ role, difficulty, company, messages });

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const rawText = await callGeminiText(prompt, apiKey, model);
        return parseReport(rawText);
      } catch (error) {
        console.warn(
          `Gemini conversation report attempt ${attempt} failed: ${error.message}`
        );
      }
    }
  }

  return buildMockReport({ role, difficulty, messages });
};
