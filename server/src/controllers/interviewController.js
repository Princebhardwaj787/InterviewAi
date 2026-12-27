import Question from "../models/Question.js";
import Interview from "../models/Interview.js";
import Answer from "../models/Answer.js";
import Company from "../models/Company.js";
import Resume from "../models/Resume.js";
import { evaluateAnswer, generateQuestions } from "../services/aiService.js";
import { awardInterviewRewards } from "../services/gamificationService.js";
import { streamInterviewReportPdf } from "../services/reportPdfService.js";
import { enqueueReviewItem } from "../services/reviewService.js";
import {
  getWeakTopics,
  persistGeneratedQuestions,
} from "../services/questionService.js";

const VALID_ROLES = ["frontend", "backend", "fullstack", "dsa", "hr"];
const VALID_DIFFICULTIES = ["easy", "medium", "hard"];
const VALID_MODES = ["standard", "adaptive", "weak-topics", "resume-based"];
const DIFFICULTY_ORDER = ["easy", "medium", "hard"];
const RAISE_THRESHOLD = 7.5;
const LOWER_THRESHOLD = 5;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolveCompany = async (companyInput) => {
  if (companyInput === undefined || companyInput === null) return null;
  const raw = String(companyInput).trim();
  if (!raw) return null;

  const or = [
    { slug: raw.toLowerCase() },
    { name: new RegExp(`^${escapeRegex(raw)}$`, "i") },
  ];
  if (/^[a-f\d]{24}$/i.test(raw)) or.push({ _id: raw });

  return Company.findOne({ $or: or });
};

const generateAndSaveQuestions = async ({
  role,
  difficulty,
  topics = [],
  count,
  company = null,
  excludeTexts = [],
  resume = null,
}) => {
  const generated = await generateQuestions({
    role,
    difficulty,
    topics,
    count,
    company,
    excludeTexts,
    resume,
  });

  if (generated.length === 0) return [];

  return persistGeneratedQuestions(generated, { role, difficulty });
};

const appendAdaptiveQuestion = async (interview) => {
  const scoredAnswers = await Answer.find({
    interview: interview._id,
    "evaluation.score": { $type: "number" },
  }).select("evaluation.score");

  const runningScore =
    scoredAnswers.length > 0
      ? scoredAnswers.reduce((sum, item) => sum + item.evaluation.score, 0) /
        scoredAnswers.length
      : 0;

  const currentDifficulty =
    interview.currentDifficulty || interview.difficulty || "medium";
  const currentIndex = Math.max(
    0,
    DIFFICULTY_ORDER.indexOf(currentDifficulty)
  );

  let nextIndex = currentIndex;
  if (
    runningScore >= RAISE_THRESHOLD &&
    currentIndex < DIFFICULTY_ORDER.length - 1
  ) {
    nextIndex = currentIndex + 1;
  } else if (runningScore < LOWER_THRESHOLD && currentIndex > 0) {
    nextIndex = currentIndex - 1;
  }

  const nextDifficulty = DIFFICULTY_ORDER[nextIndex];
  interview.currentDifficulty = nextDifficulty;
  interview.lastDifficultyChange =
    nextIndex > currentIndex ? "up" : nextIndex < currentIndex ? "down" : null;

  const company = interview.company
    ? await Company.findById(interview.company)
    : null;
  const askedDocs = await Question.find({
    _id: { $in: interview.questions },
  }).select("text");
  const excludeTexts = askedDocs.map((doc) => doc.text);

  const nextIds = await generateAndSaveQuestions({
    role: interview.role,
    difficulty: nextDifficulty,
    topics: company?.focusTopics || [],
    count: 1,
    company,
    excludeTexts,
  });

  const nextId = nextIds.find(
    (id) =>
      !interview.questions.some(
        (existingId) => existingId.toString() === id.toString()
      )
  );

  if (nextId) {
    interview.questions.push(nextId);
  }

  await interview.save();

  if (!nextId) {
    return { nextQuestion: null };
  }

  await interview.populate({ path: "questions", select: "-idealPoints" });
  return { nextQuestion: interview.questions[interview.questions.length - 1] };
};

const pickQuestions = async (role, difficulty, count) => {
  const exactMatches = await Question.aggregate([
    { $match: { role, difficulty } },
    { $sample: { size: count } },
    { $project: { _id: 1 } },
  ]);

  let selectedIds = exactMatches.map((q) => q._id);

  if (selectedIds.length < count) {
    const remaining = count - selectedIds.length;
    const roleFallbacks = await Question.aggregate([
      {
        $match: {
          role,
          _id: { $nin: selectedIds },
        },
      },
      { $sample: { size: remaining } },
      { $project: { _id: 1 } },
    ]);

    selectedIds = selectedIds.concat(roleFallbacks.map((q) => q._id));
  }

  return selectedIds;
};

export const createInterview = async (req, res, next) => {
  try {
    const {
      role,
      difficulty,
      count,
      company: companyInput,
      mode: rawMode,
      resumeId,
    } = req.body ?? {};
    const requestedCount = Number(count);
    const mode =
      typeof rawMode === "string" && rawMode.trim()
        ? rawMode.trim()
        : "standard";

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid role selected",
        data: null,
      });
    }

    if (!VALID_DIFFICULTIES.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: "Invalid difficulty selected",
        data: null,
      });
    }

    if (!VALID_MODES.includes(mode)) {
      return res.status(400).json({
        success: false,
        message: "Mode must be standard, adaptive, weak-topics, or resume-based",
        data: null,
      });
    }

    if (
      !Number.isInteger(requestedCount) ||
      requestedCount < 3 ||
      requestedCount > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Count must be an integer between 3 and 10",
        data: null,
      });
    }

    const company = await resolveCompany(companyInput);

    if (companyInput && !company) {
      return res.status(400).json({
        success: false,
        message: "Invalid company selected",
        data: null,
      });
    }

    const companyTopics =
      company?.focusTopics?.length > 0 ? company.focusTopics : [];

    let questionIds = [];
    let targetCount = null;
    let currentDifficulty = null;

    if (mode === "adaptive") {
      targetCount = requestedCount;
      currentDifficulty = difficulty;
      questionIds = await generateAndSaveQuestions({
        role,
        difficulty,
        topics: companyTopics,
        count: 1,
        company,
      });
    } else if (mode === "resume-based") {
      const resume = resumeId
        ? await Resume.findOne({ _id: resumeId, user: req.user._id })
        : await Resume.findOne({ user: req.user._id }).sort({ createdAt: -1 });

      if (!resume) {
        return res.status(resumeId ? 404 : 400).json({
          success: false,
          message: resumeId
            ? "Resume not found"
            : "Upload a resume before starting a resume-based interview",
          data: null,
        });
      }

      const resumeSkills = Array.isArray(resume.parsed?.skills)
        ? resume.parsed.skills.filter(Boolean).slice(0, 5)
        : [];

      questionIds = await generateAndSaveQuestions({
        role,
        difficulty,
        topics: resumeSkills.length > 0 ? resumeSkills : companyTopics,
        count: requestedCount,
        company,
        resume: resume.parsed,
      });
    } else if (mode === "weak-topics") {
      const weakTopics = await getWeakTopics(req.user._id);
      questionIds = await generateAndSaveQuestions({
        role,
        difficulty,
        topics: weakTopics.length > 0 ? weakTopics : companyTopics,
        count: requestedCount,
        company,
      });
    } else if (company) {
      questionIds = await generateAndSaveQuestions({
        role,
        difficulty,
        topics: companyTopics,
        count: requestedCount,
        company,
      });
    } else {
      questionIds = await pickQuestions(role, difficulty, requestedCount);
    }

    if (questionIds.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No questions available for the selected role",
        data: null,
      });
    }

    const interview = await Interview.create({
      user: req.user._id,
      role,
      difficulty,
      company: company?._id ?? null,
      mode,
      targetCount,
      currentDifficulty,
      questions: questionIds,
    });

    await interview.populate([
      { path: "questions", select: "-idealPoints" },
      {
        path: "company",
        select: "name slug focusTopics rounds difficultyBias tips",
      },
    ]);

    return res.status(201).json({
      success: true,
      message: "Interview created successfully",
      data: { interview },
    });
  } catch (error) {
    next(error);
  }
};

export const getMyInterviews = async (req, res, next) => {
  try {
    const interviews = await Interview.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate({ path: "questions", select: "text role difficulty type topic" });

    return res.status(200).json({
      success: true,
      message: "Interviews retrieved successfully",
      data: { interviews },
    });
  } catch (error) {
    next(error);
  }
};

export const getInterviewById = async (req, res, next) => {
  try {
    const interview = await Interview.findById(req.params.id).populate([
      { path: "questions", select: "-idealPoints" },
      {
        path: "company",
        select: "name slug focusTopics rounds difficultyBias tips",
      },
    ]);

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
        data: null,
      });
    }

    if (interview.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to access this interview",
        data: null,
      });
    }

    const answers = await Answer.find({ interview: interview._id });

    return res.status(200).json({
      success: true,
      message: "Interview retrieved successfully",
      data: { interview, answers },
    });
  } catch (error) {
    next(error);
  }
};

export const saveAnswer = async (req, res, next) => {
  try {
    const { questionId, answerText = "", timeTaken = 0 } = req.body ?? {};
    const interview = await Interview.findById(req.params.id);

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
        data: null,
      });
    }

    if (interview.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to update this interview",
        data: null,
      });
    }

    if (interview.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "Cannot save answers to a completed interview",
        data: null,
      });
    }

    const belongsToInterview = interview.questions.some(
      (id) => id.toString() === String(questionId)
    );

    if (!belongsToInterview) {
      return res.status(400).json({
        success: false,
        message: "Question does not belong to this interview",
        data: null,
      });
    }

    const cleanedAnswer = typeof answerText === "string" ? answerText.trim() : "";

    const answer = await Answer.findOneAndUpdate(
      { interview: interview._id, question: questionId },
      {
        answerText: cleanedAnswer,
        timeTaken: Math.max(0, Number(timeTaken) || 0),
      },
      { upsert: true, returnDocument: "after", runValidators: true }
    );

    const questionDoc = await Question.findById(questionId);
    if (questionDoc) {
      answer.evaluation = await evaluateAnswer({
        question: questionDoc.text,
        idealPoints: questionDoc.idealPoints,
        answerText: cleanedAnswer,
        type: questionDoc.type,
      });
      await answer.save();

      if (
        typeof answer.evaluation?.score === "number" &&
        answer.evaluation.score < 6
      ) {
        try {
          await enqueueReviewItem({
            userId: req.user._id,
            questionId: questionDoc._id,
            questionText: questionDoc.text,
            topic: questionDoc.topic,
            idealPoints: questionDoc.idealPoints || [],
            interviewId: interview._id,
            score: answer.evaluation.score,
          });
        } catch (reviewError) {
          console.warn(
            `Review queue update failed for question ${questionDoc._id}: ${reviewError.message}`
          );
        }
      }
    }

    let nextQuestion = null;
    const lastQuestionId =
      interview.questions[interview.questions.length - 1]?.toString();
    const targetCount = interview.targetCount || 0;

    if (
      interview.mode === "adaptive" &&
      lastQuestionId === String(questionId) &&
      targetCount > 0 &&
      interview.questions.length < targetCount
    ) {
      const adaptive = await appendAdaptiveQuestion(interview);
      nextQuestion = adaptive.nextQuestion;
    }

    return res.status(200).json({
      success: true,
      message: "Answer saved and evaluated successfully",
      data: {
        answer,
        nextQuestion,
        currentDifficulty: interview.currentDifficulty,
        lastDifficultyChange: interview.lastDifficultyChange,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const completeInterview = async (req, res, next) => {
  try {
    const interview = await Interview.findById(req.params.id);

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
        data: null,
      });
    }

    if (interview.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to complete this interview",
        data: null,
      });
    }

    const answers = await Answer.find({ interview: interview._id });
    const scored = answers.filter(
      (a) => typeof a.evaluation?.score === "number"
    );
    const overallScore =
      scored.length > 0
        ? Math.round(
            (scored.reduce((sum, a) => sum + a.evaluation.score, 0) /
              scored.length) *
              10
          ) / 10
        : 0;

    if (interview.status !== "completed" || interview.overallScore === null) {
      interview.status = "completed";
      interview.overallScore = overallScore;
      interview.completedAt = interview.completedAt || new Date();
      await interview.save();
    }

    let gamification = null;
    try {
      gamification = await awardInterviewRewards({
        userId: req.user._id,
        interviewId: interview._id,
        score: overallScore,
      });
    } catch (rewardError) {
      console.error(
        `Gamification reward failed for interview ${interview._id}: ${rewardError.message}`
      );
    }

    return res.status(200).json({
      success: true,
      message: "Interview completed successfully",
      data: { interview, gamification },
    });
  } catch (error) {
    next(error);
  }
};

export const getInterviewReport = async (req, res, next) => {
  try {
    const interview = await Interview.findById(req.params.id).populate({
      path: "questions",
      select: "text role difficulty type topic idealPoints",
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
        data: null,
      });
    }

    if (interview.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to view this interview report",
        data: null,
      });
    }

    const answers = await Answer.find({ interview: interview._id });
    const answerByQuestion = new Map(
      answers.map((ans) => [ans.question.toString(), ans])
    );

    const items = interview.questions.map((question) => {
      const answer = answerByQuestion.get(question._id.toString()) || null;
      return {
        question,
        answer: answer
          ? {
              _id: answer._id,
              answerText: answer.answerText,
              timeTaken: answer.timeTaken,
              evaluation: answer.evaluation,
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Interview report retrieved successfully",
      data: {
        interview: {
          _id: interview._id,
          role: interview.role,
          difficulty: interview.difficulty,
          status: interview.status,
          overallScore: interview.overallScore,
          createdAt: interview.createdAt,
          completedAt: interview.completedAt,
          totalQuestions: interview.questions.length,
        },
        items,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getInterviewReportPdf = async (req, res, next) => {
  try {
    const interview = await Interview.findById(req.params.id).populate({
      path: "questions",
      select: "text role difficulty type topic idealPoints",
    });

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: "Interview not found",
        data: null,
      });
    }

    if (interview.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "Not authorized to download this interview report",
        data: null,
      });
    }

    const answers = await Answer.find({ interview: interview._id });
    const answerByQuestion = new Map(
      answers.map((ans) => [ans.question.toString(), ans])
    );

    const items = interview.questions.map((question) => {
      const answer = answerByQuestion.get(question._id.toString()) || null;
      return {
        question,
        answer: answer
          ? {
              answerText: answer.answerText,
              timeTaken: answer.timeTaken,
              evaluation: answer.evaluation,
            }
          : null,
      };
    });

    streamInterviewReportPdf(res, { user: req.user, interview, items });
  } catch (error) {
    next(error);
  }
};
