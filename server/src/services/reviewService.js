import ReviewItem from "../models/ReviewItem.js";

export const REVIEW_INTERVALS = [1, 3, 7, 14];
const MAX_STEP = REVIEW_INTERVALS.length - 1;

const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export const formatReviewItem = (item) => ({
  _id: item._id,
  questionId: item.question,
  questionText: item.questionText,
  topic: item.topic,
  idealPoints: item.idealPoints || [],
  easeFactor: item.easeFactor,
  step: item.step,
  interval: item.interval,
  repetitions: item.repetitions,
  lapses: item.lapses,
  dueDate: item.dueDate,
  lastScore: item.lastScore,
  lastReviewedAt: item.lastReviewedAt,
});

export const enqueueReviewItem = async ({
  userId,
  questionId,
  questionText,
  topic,
  idealPoints = [],
  interviewId = null,
  score,
}) => {
  const now = new Date();
  const dueDate = addDays(now, REVIEW_INTERVALS[0]);
  const existing = await ReviewItem.findOne({
    user: userId,
    question: questionId,
  });

  if (existing) {
    existing.questionText = questionText || existing.questionText;
    existing.topic = topic || existing.topic;
    existing.idealPoints =
      idealPoints.length > 0 ? idealPoints : existing.idealPoints;
    if (interviewId) existing.interview = interviewId;
    existing.lastScore = score;
    existing.step = 0;
    existing.interval = REVIEW_INTERVALS[0];
    existing.repetitions = 0;
    existing.dueDate = dueDate;
    await existing.save();
    return existing;
  }

  return ReviewItem.create({
    user: userId,
    question: questionId,
    interview: interviewId,
    questionText,
    topic,
    idealPoints,
    lastScore: score,
    easeFactor: 2.5,
    step: 0,
    interval: REVIEW_INTERVALS[0],
    repetitions: 0,
    lapses: 0,
    dueDate,
  });
};

export const gradeReview = async (item, grade) => {
  const now = new Date();
  let ease = item.easeFactor || 2.5;
  let step = item.step || 0;
  let interval = item.interval || REVIEW_INTERVALS[0];
  let repetitions = item.repetitions || 0;
  let lapses = item.lapses || 0;

  if (grade === "again") {
    step = 0;
    interval = REVIEW_INTERVALS[0];
    repetitions = 0;
    lapses += 1;
    ease = Math.max(1.3, ease - 0.2);
  } else if (grade === "hard") {
    interval = Math.max(1, Math.round(interval * 1.2));
    repetitions += 1;
    ease = Math.max(1.3, ease - 0.15);
  } else if (grade === "good") {
    step = Math.min(step + 1, MAX_STEP);
    interval = REVIEW_INTERVALS[step];
    repetitions += 1;
  } else {
    step = Math.min(step + 2, MAX_STEP);
    interval = REVIEW_INTERVALS[step];
    repetitions += 1;
    ease = Math.min(3, ease + 0.15);
  }

  item.easeFactor = ease;
  item.step = step;
  item.interval = interval;
  item.repetitions = repetitions;
  item.lapses = lapses;
  item.dueDate = addDays(now, interval);
  item.lastReviewedAt = now;

  await item.save();
  return item;
};
