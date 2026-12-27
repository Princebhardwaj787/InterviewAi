import Question from "../models/Question.js";

const DEFAULT_MODEL = "gemini-2.5-flash";

const clampScore = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(Math.min(10, Math.max(0, num)) * 10) / 10;
};

const stripCodeFences = (text) =>
  text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

const parseAndValidate = (rawText) => {
  const cleaned = stripCodeFences(rawText);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model response");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));

  if (
    parsed === null ||
    typeof parsed !== "object" ||
    typeof parsed.score !== "number" ||
    typeof parsed.clarity !== "number" ||
    typeof parsed.technicalDepth !== "number" ||
    !Array.isArray(parsed.strengths) ||
    !Array.isArray(parsed.improvements) ||
    typeof parsed.idealAnswer !== "string" ||
    !parsed.idealAnswer.trim()
  ) {
    throw new Error("Model JSON failed schema validation");
  }

  return {
    score: clampScore(parsed.score),
    clarity: clampScore(parsed.clarity),
    technicalDepth: clampScore(parsed.technicalDepth),
    strengths: parsed.strengths
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, 5),
    improvements: parsed.improvements
      .map((s) => String(s).trim())
      .filter(Boolean)
      .slice(0, 5),
    idealAnswer: parsed.idealAnswer.trim(),
  };
};

const buildCodingPrompt = ({ question, idealPoints, answerText }) => {
  const pointsText =
    Array.isArray(idealPoints) && idealPoints.length > 0
      ? idealPoints.map((p) => `- ${p}`).join("\n")
      : "- Correct logic, clean code, and optimal complexity";

  return [
    "You are a senior software engineer conducting a strict coding interview review.",
    `Coding problem: ${question}`,
    "Key concepts expected:",
    pointsText,
    `Candidate code submission: """${answerText || "(no code provided)"}"""`,
    "",
    "Review the submission thoroughly:",
    "- Evaluate correctness and edge-case handling.",
    "- Include time and space complexity analysis in improvements.",
    "- Comment on code clarity, naming, and style in improvements.",
    "- Put a complete, clean, working model solution (with brief complexity comment) in idealAnswer.",
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    '{ "score": number (0-10), "clarity": number (0-10), "technicalDepth": number (0-10), "strengths": [string], "improvements": [string], "idealAnswer": string }',
  ].join("\n");
};

const buildPrompt = ({ question, idealPoints, answerText, type }) => {
  if (type === "coding") {
    return buildCodingPrompt({ question, idealPoints, answerText });
  }

  const pointsText =
    Array.isArray(idealPoints) && idealPoints.length > 0
      ? idealPoints.map((p) => `- ${p}`).join("\n")
      : "- Clear, accurate, and well-structured response";

  return [
    "You are a strict, fair technical interviewer evaluating a candidate's response.",
    `Question type: ${type || "theory"}`,
    `Question: ${question}`,
    "Ideal points to cover:",
    pointsText,
    `Candidate answer: """${answerText || "(no answer provided)"}"""`,
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    '{ "score": number (0-10), "clarity": number (0-10), "technicalDepth": number (0-10), "strengths": [string], "improvements": [string], "idealAnswer": string }',
  ].join("\n");
};

const buildMockEvaluation = ({ idealPoints = [], answerText = "", type }) => {
  const trimmed = answerText.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

  let score = 0;
  let clarity = 0;
  let technicalDepth = 0;

  if (wordCount === 0) {
    score = 0;
    clarity = 0;
    technicalDepth = 0;
  } else if (wordCount < 15) {
    score = 3.0;
    clarity = 3.5;
    technicalDepth = 2.5;
  } else if (wordCount < 45) {
    score = 5.5;
    clarity = 6.0;
    technicalDepth = 5.0;
  } else if (wordCount < 90) {
    score = 7.2;
    clarity = 7.5;
    technicalDepth = 7.0;
  } else {
    score = 8.4;
    clarity = 8.5;
    technicalDepth = 8.2;
  }

  const strengths =
    wordCount === 0
      ? ["Attempt recorded for review."]
      : [
          wordCount >= 45
            ? "Provided a reasonably detailed response."
            : "Attempted the question concisely.",
          type === "coding"
            ? "Showed willingness to walk through a coding solution."
            : "Stayed focused on the prompt.",
        ];

  const improvements =
    type === "coding"
      ? [
          "Correctness: verify edge cases such as empty, null, or boundary inputs.",
          "Complexity: state the time and space complexity and check if it can be improved.",
          "Style: keep variable names descriptive and break logic into small helpers.",
          ...(idealPoints.length > 0
            ? idealPoints.map((point) => `Key point: ${point}`)
            : []),
        ].slice(0, 5)
      : idealPoints.length > 0
        ? idealPoints.map((point) => `Cover this clearly: ${point}`)
        : [
            "Include concrete examples and edge cases to strengthen your answer.",
            "Explain trade-offs and underlying concepts more thoroughly.",
          ];

  const idealAnswer =
    type === "coding"
      ? `// Model solution outline (set GEMINI_API_KEY for full AI-generated code)\n// Key requirements:\n${
          idealPoints.length > 0
            ? idealPoints.map((p) => `// - ${p}`).join("\n")
            : "// - Handle core cases and edge cases cleanly\n// - Aim for optimal time and space complexity"
        }`
      : idealPoints.length > 0
        ? `A strong answer should cover: ${idealPoints.join("; ")}.`
        : "A strong answer explains the core concept clearly, addresses key trade-offs, and includes a concise example.";

  return {
    score,
    clarity,
    technicalDepth,
    strengths,
    improvements,
    idealAnswer,
  };
};

const callGemini = async (prompt, apiKey, model) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText || typeof rawText !== "string") {
      throw new Error("Empty response from Gemini API");
    }

    return parseAndValidate(rawText);
  } finally {
    clearTimeout(timeoutId);
  }
};

export const evaluateAnswer = async ({
  question,
  idealPoints = [],
  answerText = "",
  type = "theory",
}) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const trimmedAnswer = typeof answerText === "string" ? answerText.trim() : "";

  if (!apiKey || !trimmedAnswer) {
    return buildMockEvaluation({
      idealPoints,
      answerText: trimmedAnswer,
      type,
    });
  }

  const prompt = buildPrompt({
    question,
    idealPoints,
    answerText: trimmedAnswer,
    type,
  });

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return await callGemini(prompt, apiKey, model);
    } catch (error) {
      console.warn(
        `Gemini evaluation attempt ${attempt} failed: ${error.message}`
      );
    }
  }

  return buildMockEvaluation({
    idealPoints,
    answerText: trimmedAnswer,
    type,
  });
};

const VALID_TYPES = ["theory", "coding"];

const parseAndValidateQuestions = (rawText, count, role) => {
  const cleaned = stripCodeFences(rawText);
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON array found in generated questions response");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Generated questions response is not a non-empty array");
  }

  const normalized = parsed
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const text = typeof item.text === "string" ? item.text.trim() : "";
      const topic = typeof item.topic === "string" ? item.topic.trim() : "";
      const rawType =
        typeof item.type === "string" ? item.type.trim().toLowerCase() : "";
      const type =
        role === "hr"
          ? "theory"
          : VALID_TYPES.includes(rawType)
            ? rawType
            : "theory";
      const idealPoints = Array.isArray(item.idealPoints)
        ? item.idealPoints
            .map((p) => String(p).trim())
            .filter(Boolean)
            .slice(0, 6)
        : [];

      return { text, topic: topic || "General", type, idealPoints };
    })
    .filter((item) => item.text.length >= 10 && item.idealPoints.length > 0);

  if (normalized.length === 0) {
    throw new Error("No valid questions passed validation");
  }

  return normalized.slice(0, count);
};

const buildQuestionGenerationPrompt = ({
  role,
  difficulty,
  topics,
  count,
  company,
  excludeTexts = [],
  resume = null,
}) => {
  const topicText =
    Array.isArray(topics) && topics.length > 0
      ? topics.join(", ")
      : `Core ${role} concepts`;

  let companyContext = "Target company track: General tech interview.";
  if (typeof company === "string" && company.trim()) {
    companyContext = `Target company track: ${company.trim()}.`;
  } else if (company && typeof company === "object" && company.name) {
    const parts = [
      `Target company track: ${company.name}.`,
      company.description ? `Interview style: ${company.description}` : "",
      (company.focusTopics || []).length > 0
        ? `Company focus topics: ${company.focusTopics.join(", ")}.`
        : "",
      company.difficultyBias
        ? `Expected difficulty bias: ${company.difficultyBias}. Calibrate question depth to this bias.`
        : "",
      (company.rounds || []).length > 0
        ? `Interview rounds: ${company.rounds.join(", ")}.`
        : "",
    ].filter(Boolean);
    companyContext = parts.join(" ");
  }

  const resumeLines = [];
  if (resume && typeof resume === "object") {
    const resumeSkills = Array.isArray(resume.skills)
      ? resume.skills.filter(Boolean)
      : [];
    const resumeProjects = Array.isArray(resume.projects)
      ? resume.projects.filter(Boolean)
      : [];
    const resumeExperience = Array.isArray(resume.experience)
      ? resume.experience.filter(Boolean)
      : [];

    if (
      resumeSkills.length > 0 ||
      resumeProjects.length > 0 ||
      resumeExperience.length > 0
    ) {
      resumeLines.push(
        "Candidate resume details. Generate questions tied to the candidate's actual projects, skills, and experience:"
      );
      if (resumeSkills.length > 0) {
        resumeLines.push(`Candidate skills: ${resumeSkills.join(", ")}`);
      }
      if (resumeProjects.length > 0) {
        resumeLines.push(
          `Candidate projects:\n${resumeProjects.map((p) => `- ${p}`).join("\n")}`
        );
      }
      if (resumeExperience.length > 0) {
        resumeLines.push(
          `Candidate experience:\n${resumeExperience
            .map((e) => `- ${e}`)
            .join("\n")}`
        );
      }
      resumeLines.push(
        "Ask specific questions about these projects and skills, including design choices, challenges, and trade-offs."
      );
    }
  }
  const resumeSection =
    resumeLines.length > 0 ? `\n${resumeLines.join("\n")}` : "";

  const codingInstruction =
    role === "hr"
      ? 'Set "type" to "theory" for all questions.'
      : 'Include a mix of "theory" and "coding" questions (at least 1 "coding" question if count >= 3) where appropriate for the role.';

  const avoidSection =
    Array.isArray(excludeTexts) && excludeTexts.length > 0
      ? `\nDo NOT repeat or closely paraphrase these already-asked questions:\n${excludeTexts
          .map((t) => `- ${t}`)
          .join("\n")}`
      : "";

  return [
    `Generate ${count} realistic, distinct ${difficulty}-difficulty technical interview questions for a "${role}" candidate.`,
    companyContext,
    `Prioritize these topics: ${topicText}.`,
    resumeSection,
    codingInstruction + avoidSection,
    "",
    "Return STRICT JSON ONLY as an array (no markdown, no explanation, no extra keys) matching this exact schema:",
    '[{ "text": string, "topic": string, "type": "theory" | "coding", "idealPoints": [string] }]',
  ].join("\n");
};

const callGeminiForQuestions = async (prompt, apiKey, model, count, role) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText || typeof rawText !== "string") {
      throw new Error("Empty response from Gemini API");
    }

    return parseAndValidateQuestions(rawText, count, role);
  } finally {
    clearTimeout(timeoutId);
  }
};

const fallbackFromBank = async ({
  role,
  difficulty,
  topics = [],
  count = 5,
  excludeIds = [],
  excludeTexts = [],
}) => {
  const selected = [];
  const usedIds = [...excludeIds];
  const excludedTexts = new Set(
    (Array.isArray(excludeTexts) ? excludeTexts : [])
      .map((text) => String(text || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const seenTexts = new Set();

  const pickStage = async (match) => {
    const needed = count - selected.length;
    if (needed <= 0) return;

    const sampleSize = Math.min(100, needed + excludedTexts.size + 5);
    const docs = await Question.aggregate([
      { $match: { ...match, _id: { $nin: usedIds } } },
      { $sample: { size: sampleSize } },
    ]);

    for (const doc of docs) {
      if (selected.length >= count) break;
      const key = String(doc.text || "").trim().toLowerCase();
      if (!key || seenTexts.has(key) || excludedTexts.has(key)) continue;
      seenTexts.add(key);
      usedIds.push(doc._id);
      selected.push({
        text: doc.text,
        topic: doc.topic,
        type: doc.type,
        idealPoints: doc.idealPoints || [],
      });
    }
  };

  if (Array.isArray(topics) && topics.length > 0) {
    await pickStage({ role, difficulty, topic: { $in: topics } });
    await pickStage({ role, topic: { $in: topics } });
  }

  await pickStage({ role, difficulty });
  await pickStage({ role });

  return selected;
};

const buildResumeMockQuestions = (resume, count = 5) => {
  const questions = [];
  const projects = Array.isArray(resume?.projects)
    ? resume.projects.filter(Boolean)
    : [];
  const skills = Array.isArray(resume?.skills)
    ? resume.skills.filter(Boolean)
    : [];

  for (const project of projects) {
    if (questions.length >= count) break;
    const title =
      project.length > 140 ? `${project.slice(0, 137)}...` : project;
    questions.push({
      text: `Walk me through your project: "${title}". What problem did it solve, and what was your main contribution?`,
      topic: "Projects",
      type: "theory",
      idealPoints: [
        "Explains the project goal and its users clearly",
        "Describes own role and key technical decisions",
        "Mentions challenges, trade-offs, and measurable outcome",
      ],
    });
  }

  for (const skill of skills) {
    if (questions.length >= count) break;
    questions.push({
      text: `How have you used ${skill} in your projects, and what trade-off did you make while using it?`,
      topic: skill,
      type: "theory",
      idealPoints: [
        `Gives a concrete example of using ${skill}`,
        "Explains key design choices and trade-offs",
        "Mentions mistakes, limits, or improvements",
      ],
    });
  }

  return questions.slice(0, count);
};

export const generateQuestions = async ({
  role,
  difficulty,
  topics = [],
  count = 5,
  company = null,
  excludeIds = [],
  excludeTexts = [],
  resume = null,
}) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const safeCount = Math.min(10, Math.max(1, Number(count) || 5));

  let generated = [];

  if (apiKey) {
    const prompt = buildQuestionGenerationPrompt({
      role,
      difficulty,
      topics,
      count: safeCount,
      company,
      excludeTexts,
      resume,
    });

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        generated = await callGeminiForQuestions(
          prompt,
          apiKey,
          model,
          safeCount,
          role
        );
        break;
      } catch (error) {
        console.warn(
          `Gemini question generation attempt ${attempt} failed: ${error.message}`
        );
      }
    }
  }

  if (resume && generated.length < safeCount) {
    const seen = new Set(generated.map((q) => q.text.toLowerCase()));
    const resumeItems = buildResumeMockQuestions(
      resume,
      safeCount - generated.length
    );

    for (const item of resumeItems) {
      if (generated.length >= safeCount) break;
      const key = item.text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      generated.push(item);
    }
  }

  if (generated.length < safeCount) {
    const bankItems = await fallbackFromBank({
      role,
      difficulty,
      topics,
      count: safeCount - generated.length,
      excludeIds,
      excludeTexts: [...excludeTexts, ...generated.map((q) => q.text)],
    });
    generated.push(...bankItems);
  }

  return generated.slice(0, safeCount).map((item) => ({
    text: item.text,
    topic: item.topic,
    type: item.type,
    idealPoints: item.idealPoints || [],
  }));
};

const SKILL_KEYWORDS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "Node.js",
  "Express",
  "MongoDB",
  "Mongoose",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "Redis",
  "Python",
  "Java",
  "C++",
  "C#",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "REST APIs",
  "GraphQL",
  "Redux",
  "Git",
  "GitHub",
  "Docker",
  "Kubernetes",
  "AWS",
  "Azure",
  "GCP",
  "Firebase",
  "Jest",
  "Cypress",
  "WebSockets",
  "System Design",
  "Data Structures",
  "Algorithms",
  "Machine Learning",
  "Pandas",
  "NumPy",
  "Django",
  "Flask",
  "Spring Boot",
  "Linux",
  "CI/CD",
  "Agile",
];

const STOP_WORDS = new Set([
  "about",
  "above",
  "after",
  "again",
  "against",
  "also",
  "and",
  "are",
  "because",
  "been",
  "before",
  "being",
  "between",
  "both",
  "but",
  "can",
  "could",
  "does",
  "each",
  "from",
  "have",
  "having",
  "into",
  "more",
  "most",
  "must",
  "need",
  "other",
  "over",
  "same",
  "should",
  "some",
  "such",
  "than",
  "that",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "through",
  "under",
  "using",
  "very",
  "want",
  "well",
  "what",
  "when",
  "where",
  "which",
  "while",
  "will",
  "with",
  "within",
  "without",
  "work",
  "working",
  "would",
  "your",
]);

const escapeSkillRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const extractSkillsFromText = (text) => {
  const source = typeof text === "string" ? text : "";
  if (!source.trim()) return [];

  return SKILL_KEYWORDS.filter((skill) => {
    const pattern = new RegExp(
      `(^|[^a-z0-9+#])${escapeSkillRegex(skill)}([^a-z0-9+#]|$)`,
      "i"
    );
    return pattern.test(source);
  });
};

const toStringArray = (value, limit = 10) => {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string" || typeof item === "number")
    .map((item) => String(item).trim())
    .filter(Boolean)
    .slice(0, limit);
};

const extractJsonObject = (rawText) => {
  const cleaned = stripCodeFences(rawText);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object found in model response");
  }

  return JSON.parse(cleaned.slice(start, end + 1));
};

const callGeminiJson = async (
  prompt,
  apiKey,
  model,
  { temperature = 0.2, timeoutMs = 20000 } = {}
) => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText || typeof rawText !== "string") {
      throw new Error("Empty response from Gemini API");
    }

    return rawText;
  } finally {
    clearTimeout(timeoutId);
  }
};

const RESUME_ANALYSIS_SCHEMA =
  '{ "skills": [string], "projects": [string], "experience": [string], "education": [string], "strengths": [string], "weaknesses": [string], "atsTips": [string] }';

const buildResumeAnalysisPrompt = (text) =>
  [
    "You are a strict technical recruiter and ATS resume analyzer.",
    "Analyze the resume text below. Extract only facts present in the resume.",
    'For "projects" and "experience", write one concise string per item, including the tech stack and impact when present.',
    'For "education", write one concise string per qualification.',
    '"strengths" and "weaknesses" must be specific to this resume.',
    '"atsTips" must be actionable tips to improve ATS parsing and keyword matching.',
    "Resume text:",
    `"""${text}"""`,
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    RESUME_ANALYSIS_SCHEMA,
  ].join("\n");

const parseResumeAnalysis = (rawText) => {
  const parsed = extractJsonObject(rawText);
  const keys = [
    "skills",
    "projects",
    "experience",
    "education",
    "strengths",
    "weaknesses",
    "atsTips",
  ];

  if (
    !parsed ||
    typeof parsed !== "object" ||
    keys.some((key) => !Array.isArray(parsed[key]))
  ) {
    throw new Error("Resume analysis JSON failed schema validation");
  }

  return {
    skills: toStringArray(parsed.skills, 20),
    projects: toStringArray(parsed.projects, 8),
    experience: toStringArray(parsed.experience, 8),
    education: toStringArray(parsed.education, 6),
    strengths: toStringArray(parsed.strengths, 6),
    weaknesses: toStringArray(parsed.weaknesses, 6),
    atsTips: toStringArray(parsed.atsTips, 6),
  };
};

const buildMockResumeAnalysis = (text) => {
  const raw = typeof text === "string" ? text : "";
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 8);

  const skills = extractSkillsFromText(raw).slice(0, 20);

  const pickLines = (pattern, limit) => {
    const picked = [];
    const seen = new Set();

    for (const line of lines) {
      if (!pattern.test(line)) continue;
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(line.length > 180 ? `${line.slice(0, 177)}...` : line);
      if (picked.length >= limit) break;
    }

    return picked;
  };

  const projects = pickLines(
    /\b(project|built|developed|implemented|created|designed)\b/i,
    6
  );
  const experience = pickLines(
    /\b(experience|intern|internship|worked|developer|engineer|analyst|company)\b/i,
    6
  );
  const education = pickLines(
    /\b(education|b\.?tech|b\.?e\.?|bachelor|master|mba|university|college|degree|school)\b/i,
    4
  );
  const wordCount = raw.trim() ? raw.trim().split(/\s+/).length : 0;

  const strengths = [];
  if (skills.length >= 5) {
    strengths.push(
      `Covers ${skills.length} in-demand technical skills including ${skills
        .slice(0, 4)
        .join(", ")}.`
    );
  } else if (skills.length > 0) {
    strengths.push(
      `Lists relevant technical skills such as ${skills.slice(0, 3).join(", ")}.`
    );
  }
  if (projects.length > 0) {
    strengths.push("Includes hands-on project descriptions.");
  }
  if (experience.length > 0) {
    strengths.push("Shows practical work or internship experience.");
  }
  if (education.length > 0) {
    strengths.push("Includes an education section.");
  }
  if (wordCount >= 250) {
    strengths.push("Resume has enough detail for keyword matching.");
  }
  if (strengths.length === 0) {
    strengths.push(
      "Resume text was extracted successfully and can be improved with more detail."
    );
  }

  const weaknesses = [];
  if (skills.length === 0) {
    weaknesses.push(
      "No clear technical skills were detected. Add a dedicated Skills section."
    );
  }
  if (projects.length === 0) {
    weaknesses.push(
      "No clear project descriptions were detected. Add 2-3 projects with your role and results."
    );
  }
  if (experience.length === 0) {
    weaknesses.push(
      "No work or internship experience was detected. Add internships, freelance work, or open-source work."
    );
  }
  if (education.length === 0) {
    weaknesses.push(
      "No education details were detected. Add your degree, college, and graduation year."
    );
  }
  if (wordCount < 250) {
    weaknesses.push(
      "Resume text is short. Add measurable impact and more detail to each section."
    );
  }
  if (weaknesses.length === 0) {
    weaknesses.push(
      "Add measurable numbers (users, speed, percentage) to make achievements stronger."
    );
  }

  const atsTips = [
    "Use standard section headings: Skills, Projects, Experience, Education.",
    "Start each bullet with an action verb and add measurable results.",
    "Mirror keywords from the target job description in your skills and projects.",
    "Keep a single-column layout and avoid tables, images, and icons that ATS may skip.",
  ];
  if (projects.length === 0) {
    atsTips.push(
      "Add project titles with the tech stack you used so ATS can match keywords."
    );
  }
  if (skills.length < 5) {
    atsTips.push(
      "List more role-specific tools and technologies in a simple comma-separated Skills section."
    );
  }

  return {
    skills,
    projects: projects.slice(0, 6),
    experience: experience.slice(0, 6),
    education: education.slice(0, 4),
    strengths: strengths.slice(0, 5),
    weaknesses: weaknesses.slice(0, 5),
    atsTips: atsTips.slice(0, 6),
  };
};

export const analyzeResume = async (text) => {
  const raw = typeof text === "string" ? text.trim() : "";
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (!raw) {
    return buildMockResumeAnalysis("");
  }

  if (apiKey) {
    const prompt = buildResumeAnalysisPrompt(raw.slice(0, 15000));

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const rawText = await callGeminiJson(prompt, apiKey, model, {
          temperature: 0.2,
          timeoutMs: 20000,
        });
        return parseResumeAnalysis(rawText);
      } catch (error) {
        console.warn(
          `Gemini resume analysis attempt ${attempt} failed: ${error.message}`
        );
      }
    }
  }

  return buildMockResumeAnalysis(raw);
};

const JD_MATCH_SCHEMA =
  '{ "matchScore": number (0-100), "matchedSkills": [string], "missingSkills": [string], "suggestions": [string] }';

const buildJdMatchPrompt = (resumeText, jobDescription) =>
  [
    "You are a strict ATS and job-description matching assistant.",
    "Compare the resume with the job description and find skill gaps.",
    "matchScore must be an integer from 0 to 100 based on how well the resume matches the job description.",
    '"matchedSkills" are skills required by the job that appear in the resume.',
    '"missingSkills" are important skills from the job description not found in the resume.',
    '"suggestions" are short, actionable steps to improve the match.',
    "Resume text:",
    `"""${resumeText}"""`,
    "Job description:",
    `"""${jobDescription}"""`,
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    JD_MATCH_SCHEMA,
  ].join("\n");

const parseJdMatch = (rawText) => {
  const parsed = extractJsonObject(rawText);

  if (
    !parsed ||
    typeof parsed !== "object" ||
    typeof parsed.matchScore !== "number" ||
    !Array.isArray(parsed.matchedSkills) ||
    !Array.isArray(parsed.missingSkills) ||
    !Array.isArray(parsed.suggestions)
  ) {
    throw new Error("Job match JSON failed schema validation");
  }

  return {
    matchScore: Math.round(Math.min(100, Math.max(0, parsed.matchScore))),
    matchedSkills: toStringArray(parsed.matchedSkills, 25),
    missingSkills: toStringArray(parsed.missingSkills, 25),
    suggestions: toStringArray(parsed.suggestions, 6),
  };
};

const buildMockJdMatch = ({ resumeText, jobDescription }) => {
  const resumeLower = String(resumeText || "").toLowerCase();
  let targetSkills = extractSkillsFromText(jobDescription);

  if (targetSkills.length === 0) {
    const tokens =
      String(jobDescription || "")
        .toLowerCase()
        .match(/[a-z][a-z0-9+#.]{3,}/g) || [];
    const counts = new Map();

    for (const token of tokens) {
      if (STOP_WORDS.has(token)) continue;
      counts.set(token, (counts.get(token) || 0) + 1);
    }

    targetSkills = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([token]) => token);
  }

  const matchedSkills = [];
  const missingSkills = [];

  for (const skill of targetSkills) {
    if (resumeLower.includes(skill.toLowerCase())) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const total = matchedSkills.length + missingSkills.length;
  const matchScore =
    total > 0 ? Math.round((matchedSkills.length / total) * 100) : 0;

  const suggestions = [];
  if (missingSkills.length > 0) {
    suggestions.push(
      `Add the missing keywords where you have real experience: ${missingSkills
        .slice(0, 5)
        .join(", ")}.`
    );
  }
  if (matchedSkills.length > 0) {
    suggestions.push(
      `Keep your matched skills visible: ${matchedSkills
        .slice(0, 5)
        .join(", ")}.`
    );
  }
  suggestions.push(
    "Add measurable results to projects that use the job's key skills."
  );
  suggestions.push(
    "Use the same skill names as the job description so ATS keyword matching works."
  );
  if (matchScore < 50) {
    suggestions.push(
      "Highlight your most relevant projects first to raise the match score."
    );
  }

  return {
    matchScore,
    matchedSkills: matchedSkills.slice(0, 25),
    missingSkills: missingSkills.slice(0, 25),
    suggestions: suggestions.slice(0, 6),
  };
};

export const matchJD = async ({ resumeText, jobDescription }) => {
  const resume = typeof resumeText === "string" ? resumeText.trim() : "";
  const jd = typeof jobDescription === "string" ? jobDescription.trim() : "";
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;

  if (apiKey && jd) {
    const prompt = buildJdMatchPrompt(
      resume.slice(0, 12000),
      jd.slice(0, 8000)
    );

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const rawText = await callGeminiJson(prompt, apiKey, model, {
          temperature: 0.2,
          timeoutMs: 20000,
        });
        return parseJdMatch(rawText);
      } catch (error) {
        console.warn(
          `Gemini JD match attempt ${attempt} failed: ${error.message}`
        );
      }
    }
  }

  return buildMockJdMatch({ resumeText: resume, jobDescription: jd });
};

const ROLE_FOCUS_TOPICS = {
  frontend: [
    "JavaScript fundamentals",
    "React",
    "CSS and responsive layout",
    "Browser APIs",
    "Frontend system design",
  ],
  backend: [
    "Node.js and Express",
    "Databases and MongoDB",
    "REST API design",
    "Authentication and security",
    "System design basics",
  ],
  fullstack: [
    "JavaScript fundamentals",
    "React",
    "Node.js and Express",
    "MongoDB",
    "Fullstack system design",
  ],
  dsa: [
    "Arrays and strings",
    "Hashing",
    "Recursion and backtracking",
    "Trees and graphs",
    "Dynamic programming",
  ],
  hr: [
    "STAR method answers",
    "Behavioral questions",
    "Communication skills",
    "Conflict resolution",
    "Salary negotiation",
  ],
};

const ROADMAP_SCHEMA =
  '{ "weeklyPlan": [{ "week": number, "theme": string, "goals": [string], "topics": [string], "resources": [{ "title": string, "url": string, "type": string }], "tasks": [string] }] }';

const buildRoadmapPrompt = ({ weakTopics, targetRole, weeks }) => {
  const topicsText =
    Array.isArray(weakTopics) && weakTopics.length > 0
      ? weakTopics.join(", ")
      : "General core concepts for the role";

  return [
    `Create a ${weeks}-week personalized study roadmap for a candidate preparing for a "${targetRole}" interview.`,
    `Weak topics to focus on: ${topicsText}.`,
    `Return exactly ${weeks} weekly entries, numbered 1 to ${weeks}.`,
    "Each week must have a short theme, 2-4 goals, 1-4 topics, 1-3 resources with real http(s) URLs, and 2-5 concrete tasks.",
    "",
    "Return STRICT JSON ONLY (no markdown, no explanation, no extra keys) matching this exact schema:",
    ROADMAP_SCHEMA,
  ].join("\n");
};

const buildTopicResources = (topic) => [
  {
    title: `${topic} interview guide`,
    url: `https://www.google.com/search?q=${encodeURIComponent(`${topic} interview questions`)}`,
    type: "article",
  },
  {
    title: `${topic} video tutorials`,
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topic} tutorial`)}`,
    type: "video",
  },
];

const buildMockRoadmap = ({ weakTopics, targetRole, weeks }) => {
  const roleLower = String(targetRole || "").toLowerCase();
  const roleKey =
    Object.keys(ROLE_FOCUS_TOPICS).find((key) => roleLower.includes(key)) ||
    "fullstack";
  const combined = [...(weakTopics || []), ...ROLE_FOCUS_TOPICS[roleKey]]
    .map((topic) => String(topic).trim())
    .filter(Boolean);
  const topics = [...new Set(combined)];
  const weeklyPlan = [];

  for (let i = 0; i < weeks; i += 1) {
    const topic = topics[i % topics.length] || "Interview practice";
    weeklyPlan.push({
      week: i + 1,
      theme: `Week ${i + 1}: ${topic}`,
      goals: [
        `Understand the core ideas of ${topic}`,
        `Answer interview questions about ${topic} with clear examples`,
      ],
      topics: [topic],
      resources: buildTopicResources(topic),
      tasks: [
        `Revise notes on ${topic}`,
        `Solve 3 practice questions on ${topic}`,
        `Write a short summary of ${topic} in your own words`,
      ],
    });
  }

  return { weeklyPlan };
};

const parseRoadmap = (rawText, weeks) => {
  const parsed = extractJsonObject(rawText);

  if (!parsed || !Array.isArray(parsed.weeklyPlan)) {
    throw new Error("Roadmap JSON failed schema validation");
  }

  const cleaned = parsed.weeklyPlan
    .slice(0, weeks)
    .map((week, index) => {
      const resources = (Array.isArray(week?.resources) ? week.resources : [])
        .map((resource) => ({
          title:
            typeof resource?.title === "string" ? resource.title.trim() : "",
          url: typeof resource?.url === "string" ? resource.url.trim() : "",
          type:
            typeof resource?.type === "string" && resource.type.trim()
              ? resource.type.trim().slice(0, 20)
              : "article",
        }))
        .filter((resource) => resource.title && /^https?:\/\//i.test(resource.url))
        .slice(0, 4);

      return {
        week: index + 1,
        theme:
          typeof week?.theme === "string" && week.theme.trim()
            ? week.theme.trim().slice(0, 120)
            : `Week ${index + 1}`,
        goals: toStringArray(week?.goals, 5),
        topics: toStringArray(week?.topics, 6),
        resources,
        tasks: toStringArray(week?.tasks, 6),
      };
    })
    .filter(
      (week) =>
        week.goals.length > 0 &&
        week.topics.length > 0 &&
        week.tasks.length > 0
    );

  if (cleaned.length === 0) {
    throw new Error("Roadmap JSON has no valid weeks");
  }

  return { weeklyPlan: cleaned };
};

const fillRoadmapWeeks = (plan, fallbackPlan, weeks) => {
  const combined = [...plan.weeklyPlan, ...fallbackPlan.weeklyPlan].slice(
    0,
    weeks
  );
  return {
    weeklyPlan: combined.map((week, index) => ({
      ...week,
      week: index + 1,
      goals: week.goals?.length ? week.goals : fallbackPlan.weeklyPlan[index]?.goals || [],
      topics: week.topics?.length
        ? week.topics
        : fallbackPlan.weeklyPlan[index]?.topics || [],
      resources: week.resources?.length
        ? week.resources
        : fallbackPlan.weeklyPlan[index]?.resources || [],
      tasks: week.tasks?.length
        ? week.tasks
        : fallbackPlan.weeklyPlan[index]?.tasks || [],
    })),
  };
};

export const generateRoadmap = async ({
  weakTopics = [],
  targetRole = "",
  weeks = 4,
}) => {
  const safeWeeks = Math.min(12, Math.max(1, Number(weeks) || 4));
  const safeTopics = toStringArray(weakTopics, 10);
  const safeRole = String(targetRole || "software engineer").trim().slice(0, 80);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const fallback = buildMockRoadmap({
    weakTopics: safeTopics,
    targetRole: safeRole,
    weeks: safeWeeks,
  });

  if (!apiKey) {
    return fallback;
  }

  const prompt = buildRoadmapPrompt({
    weakTopics: safeTopics,
    targetRole: safeRole,
    weeks: safeWeeks,
  });

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const rawText = await callGeminiJson(prompt, apiKey, model, {
        temperature: 0.4,
        timeoutMs: 25000,
      });
      const parsed = parseRoadmap(rawText, safeWeeks);
      return fillRoadmapWeeks(parsed, fallback, safeWeeks);
    } catch (error) {
      console.warn(
        `Gemini roadmap generation attempt ${attempt} failed: ${error.message}`
      );
    }
  }

  return fallback;
};
