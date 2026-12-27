import ReviewItem from "../models/ReviewItem.js";
import { formatReviewItem, gradeReview } from "../services/reviewService.js";

const VALID_GRADES = ["again", "hard", "good", "easy"];

export const getDueReviews = async (req, res, next) => {
  try {
    const now = new Date();

    const [items, dueCount, totalCount] = await Promise.all([
      ReviewItem.find({ user: req.user._id, dueDate: { $lte: now } })
        .sort({ dueDate: 1 })
        .limit(50),
      ReviewItem.countDocuments({
        user: req.user._id,
        dueDate: { $lte: now },
      }),
      ReviewItem.countDocuments({ user: req.user._id }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Due reviews retrieved successfully",
      data: {
        items: items.map(formatReviewItem),
        dueCount,
        totalCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const gradeReviewItem = async (req, res, next) => {
  try {
    const { grade } = req.body ?? {};

    if (!VALID_GRADES.includes(grade)) {
      return res.status(400).json({
        success: false,
        message: "Grade must be again, hard, good, or easy",
        data: null,
      });
    }

    const item = await ReviewItem.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Review item not found",
        data: null,
      });
    }

    const updated = await gradeReview(item, grade);

    return res.status(200).json({
      success: true,
      message: "Review grade saved",
      data: { item: formatReviewItem(updated) },
    });
  } catch (error) {
    next(error);
  }
};
