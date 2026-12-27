import Answer from "../models/Answer.js";
import Question from "../models/Question.js";

const cleanText = (value) => (typeof value === "string" ? value.trim() : "");

export const persistGeneratedQuestions = async (
  items,
  { role, difficulty, source = "ai" }
) => {
  const ids = [];
  const seenTexts = new Set();

  for (const item of items || []) {
    const text = cleanText(item?.text);
    if (text.length < 10) continue;

    const key = text.toLowerCase();
    if (seenTexts.has(key)) continue;
    seenTexts.add(key);

    const topic = cleanText(item?.topic) || "General";
    const type = item?.type === "coding" && role !== "hr" ? "coding" : "theory";
    const idealPoints = Array.isArray(item?.idealPoints)
      ? item.idealPoints
          .map((point) => String(point).trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];

    try {
      const doc = await Question.findOneAndUpdate(
        { text, role },
        {
          $setOnInsert: {
            text,
            role,
            difficulty,
            type,
            topic,
            idealPoints,
            source,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );

      if (doc) ids.push(doc._id);
    } catch (error) {
      if (error?.code === 11000) {
        const existing = await Question.findOne({ text, role });
        if (existing) ids.push(existing._id);
        continue;
      }
      throw error;
    }
  }

  return ids;
};

export const getWeakTopics = async (userId, limit = 3) => {
  if (!userId) return [];

  const rows = await Answer.aggregate([
    { $match: { "evaluation.score": { $type: "number" } } },
    {
      $lookup: {
        from: "interviews",
        localField: "interview",
        foreignField: "_id",
        as: "interviewDoc",
      },
    },
    { $unwind: "$interviewDoc" },
    { $match: { "interviewDoc.user": userId } },
    {
      $lookup: {
        from: "questions",
        localField: "question",
        foreignField: "_id",
        as: "questionDoc",
      },
    },
    { $unwind: "$questionDoc" },
    { $match: { "questionDoc.topic": { $type: "string", $ne: "" } } },
    {
      $group: {
        _id: "$questionDoc.topic",
        averageScore: { $avg: "$evaluation.score" },
        answerCount: { $sum: 1 },
      },
    },
    { $sort: { averageScore: 1, answerCount: -1, _id: 1 } },
    { $limit: limit },
  ]);

  return rows.map((row) => row._id).filter(Boolean);
};
