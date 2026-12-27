import Company from "../models/Company.js";
import Conversation from "../models/Conversation.js";
import Interview from "../models/Interview.js";
import { awardInterviewRewards } from "../services/gamificationService.js";
import {
  generateConversationReport,
  generateInterviewerReply,
  getBoundedContext,
  streamInterviewerReply,
} from "../services/conversationAi.js";

const VALID_ROLES = ["frontend", "backend", "fullstack", "dsa", "hr"];
const VALID_DIFFICULTIES = ["easy", "medium", "hard"];
const MAX_FOLLOW_UPS = 2;
const DEFAULT_QUESTION_COUNT = 5;
const MAX_CANDIDATE_MESSAGE_LENGTH = 4000;
const MAX_REPLY_LENGTH = 5000;
const STREAM_FALLBACK_REPLY =
  "I am sorry, I could not complete my reply. Could you please continue or repeat your answer?";

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolveCompany = async (companyInput) => {
  if (!companyInput) return null;
  const raw = String(companyInput).trim();
  if (!raw) return null;

  return Company.findOne({
    $or: [
      { slug: raw.toLowerCase() },
      { name: new RegExp(`^${escapeRegex(raw)}$`, "i") },
    ],
  });
};

const loadOwnedConversation = async (id, userId) => {
  const conversation = await Conversation.findById(id);
  if (!conversation) {
    return { error: { status: 404, message: "Conversation not found" } };
  }
  if (conversation.user.toString() !== userId.toString()) {
    return {
      error: { status: 403, message: "Not authorized to access this conversation" },
    };
  }
  return { conversation };
};

const getCompanyForConversation = async (conversation) => {
  if (!conversation.interview) return null;
  const interview = await Interview.findById(conversation.interview).select(
    "company role difficulty"
  );
  if (!interview) return { interview: null, company: null };
  const company = interview.company
    ? await Company.findById(interview.company).select(
        "name slug focusTopics rounds difficultyBias tips"
      )
    : null;
  return { interview, company };
};

export const startConversation = async (req, res, next) => {
  try {
    const { role, difficulty, company: companyInput, count } = req.body ?? {};
    const totalQuestions = Number.isInteger(Number(count))
      ? Math.min(10, Math.max(3, Number(count)))
      : DEFAULT_QUESTION_COUNT;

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

    const company = await resolveCompany(companyInput);
    if (companyInput && !company) {
      return res.status(400).json({
        success: false,
        message: "Invalid company selected",
        data: null,
      });
    }

    const openingMessage = await generateInterviewerReply({
      role,
      difficulty,
      company,
      turnType: "opening",
      questionNumber: 1,
      totalQuestions,
      followUpsUsed: 0,
      maxFollowUps: MAX_FOLLOW_UPS,
      summary: "",
      messages: [],
    });

    const interview = await Interview.create({
      user: req.user._id,
      role,
      difficulty,
      company: company?._id ?? null,
      mode: "conversation",
      questions: [],
    });

    const conversation = await Conversation.create({
      user: req.user._id,
      interview: interview._id,
      totalQuestions,
      messages: [
        {
          role: "interviewer",
          content: openingMessage.slice(0, MAX_REPLY_LENGTH),
        },
      ],
    });

    return res.status(201).json({
      success: true,
      message: "Conversation started successfully",
      data: { conversation },
    });
  } catch (error) {
    next(error);
  }
};

export const sendConversationMessage = async (req, res, next) => {
  try {
    const { conversation, error } = await loadOwnedConversation(
      req.params.id,
      req.user._id
    );

    if (error) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    if (conversation.status === "completed") {
      return res.status(400).json({
        success: false,
        message: "This conversation is already completed",
        data: null,
      });
    }

    if (conversation.allQuestionsAsked) {
      return res.status(400).json({
        success: false,
        message: "All questions are complete. End the interview to view the report.",
        data: null,
      });
    }

    const candidateText =
      typeof req.body?.message === "string"
        ? req.body.message.trim().slice(0, MAX_CANDIDATE_MESSAGE_LENGTH)
        : "";

    if (!candidateText) {
      return res.status(400).json({
        success: false,
        message: "message is required",
        data: null,
      });
    }

    const { interview, company } = await getCompanyForConversation(conversation);
    const role = interview?.role || "fullstack";
    const difficulty = interview?.difficulty || "medium";

    const followUpsBefore = conversation.followUpCount;
    let turnType;
    let nextFollowUpCount = followUpsBefore;
    let nextQuestionIndex = conversation.questionIndex;
    let nextQuestionNumber = conversation.questionIndex + 1;
    let allQuestionsAsked = conversation.allQuestionsAsked;

    if (followUpsBefore < MAX_FOLLOW_UPS) {
      turnType = "follow-up";
      nextFollowUpCount = followUpsBefore + 1;
    } else if (conversation.questionIndex + 1 < conversation.totalQuestions) {
      turnType = "next-question";
      nextQuestionIndex = conversation.questionIndex + 1;
      nextFollowUpCount = 0;
      nextQuestionNumber = nextQuestionIndex + 1;
    } else {
      turnType = "closing";
      allQuestionsAsked = true;
      nextQuestionNumber = conversation.totalQuestions;
    }

    const messagesForContext = [
      ...conversation.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      { role: "candidate", content: candidateText },
    ];
    const { summary, recentMessages } = getBoundedContext(messagesForContext);

    const params = {
      role,
      difficulty,
      company,
      turnType,
      questionNumber: nextQuestionNumber,
      totalQuestions: conversation.totalQuestions,
      followUpsUsed: followUpsBefore,
      maxFollowUps: MAX_FOLLOW_UPS,
      summary,
      messages: recentMessages,
    };

    const saveExchange = async (replyContent) => {
      const interviewerMessage = {
        role: "interviewer",
        content: (replyContent || STREAM_FALLBACK_REPLY).slice(
          0,
          MAX_REPLY_LENGTH
        ),
        createdAt: new Date(),
      };

      conversation.messages.push(
        {
          role: "candidate",
          content: candidateText,
          createdAt: new Date(),
        },
        interviewerMessage
      );
      conversation.followUpCount = nextFollowUpCount;
      conversation.questionIndex = nextQuestionIndex;
      conversation.allQuestionsAsked = allQuestionsAsked;

      await conversation.save();
      return conversation.messages[conversation.messages.length - 1];
    };

    const state = {
      questionIndex: nextQuestionIndex,
      followUpCount: nextFollowUpCount,
      allQuestionsAsked,
      totalQuestions: conversation.totalQuestions,
    };

    const acceptHeader = String(req.headers.accept || "").toLowerCase();
    const wantsStream =
      acceptHeader.includes("text/event-stream") && req.query.stream !== "false";

    if (!wantsStream) {
      const reply = await generateInterviewerReply(params);
      const savedMessage = await saveExchange(reply);

      return res.status(200).json({
        success: true,
        message: "Reply generated successfully",
        data: { message: savedMessage, state },
      });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    if (typeof res.flushHeaders === "function") {
      res.flushHeaders();
    }

    let replyText = "";
    let streamClosed = false;
    let finished = false;
    const abortController = new AbortController();

    const writeEvent = (event, data) => {
      if (streamClosed || res.writableEnded) return;
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch {
        streamClosed = true;
      }
    };

    const finish = async (finalText) => {
      if (finished) return;
      finished = true;

      let savedMessage = null;
      try {
        savedMessage = await saveExchange(finalText);
      } catch (saveError) {
        console.error(
          `Failed to save conversation exchange: ${saveError.message}`
        );
      }

      if (!streamClosed && !res.writableEnded) {
        writeEvent("done", { message: savedMessage, state });
        res.end();
      }
    };

    res.on("close", () => {
      if (res.writableEnded || finished) return;
      streamClosed = true;
      abortController.abort();
      finish(replyText).catch((persistError) => {
        console.error(
          `Failed to persist reply after disconnect: ${persistError.message}`
        );
      });
    });

    try {
      await streamInterviewerReply(params, {
        signal: abortController.signal,
        onDelta: (delta) => {
          if (streamClosed) return;
          replyText += delta;
          writeEvent("delta", { text: delta });
        },
      });

      await finish(replyText);
    } catch (streamError) {
      if (abortController.signal.aborted || streamClosed) {
        await finish(replyText);
        return;
      }

      console.error(`Conversation stream failed: ${streamError.message}`);
      await finish(replyText || STREAM_FALLBACK_REPLY);
    }
  } catch (error) {
    if (res.headersSent) {
      try {
        res.end();
      } catch {
        // Response already closed.
      }
      return;
    }
    next(error);
  }
};

export const endConversation = async (req, res, next) => {
  try {
    const { conversation, error } = await loadOwnedConversation(
      req.params.id,
      req.user._id
    );

    if (error) {
      return res.status(error.status).json({
        success: false,
        message: error.message,
        data: null,
      });
    }

    if (conversation.status === "completed" && conversation.report) {
      return res.status(200).json({
        success: true,
        message: "Conversation report retrieved successfully",
        data: { report: conversation.report },
      });
    }

    const { interview, company } = await getCompanyForConversation(conversation);
    const report = await generateConversationReport({
      role: interview?.role || "fullstack",
      difficulty: interview?.difficulty || "medium",
      company,
      messages: conversation.messages,
    });

    conversation.report = report;
    conversation.status = "completed";
    conversation.completedAt = new Date();
    await conversation.save();

    let gamification = null;
    if (conversation.interview) {
      await Interview.findByIdAndUpdate(conversation.interview, {
        status: "completed",
        overallScore: report.overallScore,
        completedAt: new Date(),
      });

      try {
        gamification = await awardInterviewRewards({
          userId: req.user._id,
          interviewId: conversation.interview,
          score: report.overallScore,
        });
      } catch (rewardError) {
        console.error(
          `Gamification reward failed for conversation ${conversation._id}: ${rewardError.message}`
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: "Conversation completed successfully",
      data: { report, gamification },
    });
  } catch (error) {
    next(error);
  }
};
