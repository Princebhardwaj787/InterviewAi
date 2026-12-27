import DailyChallengeAttempt from "../models/DailyChallengeAttempt.js";
import { evaluateAnswer } from "../services/aiService.js";
import {
  DAILY_CHALLENGE_XP,
  awardDailyChallengeReward,
  pickDailyQuestion,
  toDayKey,
} from "../services/gamificationService.js";

export const getDailyChallenge = async (req, res, next) => {
  try {
    const dateKey = toDayKey(new Date());
    const question = await pickDailyQuestion(dateKey);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "No questions available for the daily challenge",
        data: null,
      });
    }

    const attempt = await DailyChallengeAttempt.findOne({
      user: req.user._id,
      dateKey,
    }).select("question answerText evaluation xpAwarded createdAt");

    return res.status(200).json({
      success: true,
      message: "Daily challenge retrieved successfully",
      data: {
        dateKey,
        bonusXp: DAILY_CHALLENGE_XP,
        question,
        attempt: attempt || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const submitDailyChallenge = async (req, res, next) => {
  try {
    const answerText =
      typeof req.body?.answerText === "string"
        ? req.body.answerText.trim()
        : "";

    if (!answerText) {
      return res.status(400).json({
        success: false,
        message: "answerText is required",
        data: null,
      });
    }

    if (answerText.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "answerText cannot exceed 5000 characters",
        data: null,
      });
    }

    const now = new Date();
    const dateKey = toDayKey(now);

    const existing = await DailyChallengeAttempt.findOne({
      user: req.user._id,
      dateKey,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You already completed today's daily challenge",
        data: null,
      });
    }

    const question = await pickDailyQuestion(dateKey, {
      includeAnswers: true,
    });

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "No questions available for the daily challenge",
        data: null,
      });
    }

    const evaluation = await evaluateAnswer({
      question: question.text,
      idealPoints: question.idealPoints,
      answerText,
      type: question.type,
    });

    let attempt;
    try {
      attempt = await DailyChallengeAttempt.create({
        user: req.user._id,
        dateKey,
        question: question._id,
        answerText,
        evaluation,
      });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "You already completed today's daily challenge",
          data: null,
        });
      }
      throw createError;
    }

    const reward = await awardDailyChallengeReward({
      user: req.user,
      score: evaluation.score,
      now,
    });

    attempt.xpAwarded = true;
    await attempt.save();

    return res.status(201).json({
      success: true,
      message: "Daily challenge submitted successfully",
      data: {
        attempt: {
          _id: attempt._id,
          dateKey: attempt.dateKey,
          answerText: attempt.answerText,
          evaluation: attempt.evaluation,
          xpAwarded: attempt.xpAwarded,
          createdAt: attempt.createdAt,
        },
        reward,
      },
    });
  } catch (error) {
    next(error);
  }
};
