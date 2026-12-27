import Roadmap from "../models/Roadmap.js";
import { generateRoadmap } from "../services/aiService.js";
import { getWeakTopics } from "../services/questionService.js";

export const formatRoadmap = (doc) => {
  const weeklyPlan = (doc.weeklyPlan || []).map((week) => ({
    week: week.week,
    theme: week.theme || "",
    goals: week.goals || [],
    topics: week.topics || [],
    resources: (week.resources || []).map((resource) => ({
      title: resource.title,
      url: resource.url,
      type: resource.type || "article",
    })),
    tasks: (week.tasks || []).map((task) => ({
      _id: task._id,
      text: task.text,
      completed: Boolean(task.completed),
      completedAt: task.completedAt || null,
    })),
  }));

  const totalTasks = weeklyPlan.reduce(
    (sum, week) => sum + week.tasks.length,
    0
  );
  const completedTasks = weeklyPlan.reduce(
    (sum, week) => sum + week.tasks.filter((task) => task.completed).length,
    0
  );
  const progress =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    _id: doc._id,
    targetRole: doc.targetRole,
    weeks: doc.weeks,
    weakTopics: doc.weakTopics || [],
    weeklyPlan,
    totalTasks,
    completedTasks,
    progress,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
};

export const getRoadmap = async (req, res, next) => {
  try {
    const doc = await Roadmap.findOne({ user: req.user._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Roadmap retrieved successfully",
      data: { roadmap: doc ? formatRoadmap(doc) : null },
    });
  } catch (error) {
    next(error);
  }
};

export const generateUserRoadmap = async (req, res, next) => {
  try {
    const {
      targetRole,
      weeks: rawWeeks,
      weakTopics: providedTopics,
    } = req.body ?? {};

    const weeks = Number(rawWeeks);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > 12) {
      return res.status(400).json({
        success: false,
        message: "Weeks must be an integer between 1 and 12",
        data: null,
      });
    }

    const role = typeof targetRole === "string" ? targetRole.trim() : "";
    if (role.length < 2 || role.length > 80) {
      return res.status(400).json({
        success: false,
        message: "targetRole must be between 2 and 80 characters",
        data: null,
      });
    }

    const provided = Array.isArray(providedTopics)
      ? providedTopics
          .map((topic) => String(topic).trim())
          .filter(Boolean)
          .slice(0, 10)
      : [];

    const weakTopics =
      provided.length > 0 ? provided : await getWeakTopics(req.user._id, 5);

    const plan = await generateRoadmap({
      weakTopics,
      targetRole: role,
      weeks,
    });

    await Roadmap.deleteMany({ user: req.user._id });

    const doc = await Roadmap.create({
      user: req.user._id,
      targetRole: role,
      weeks,
      weakTopics,
      weeklyPlan: plan.weeklyPlan,
    });

    return res.status(201).json({
      success: true,
      message: "Roadmap generated successfully",
      data: { roadmap: formatRoadmap(doc) },
    });
  } catch (error) {
    next(error);
  }
};

export const updateRoadmapTask = async (req, res, next) => {
  try {
    const { taskId } = req.params;
    const { completed } = req.body ?? {};

    if (typeof completed !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "completed must be true or false",
        data: null,
      });
    }

    const doc = await Roadmap.findOne({
      user: req.user._id,
      "weeklyPlan.tasks._id": taskId,
    });

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: "Roadmap or task not found",
        data: null,
      });
    }

    let found = false;
    for (const week of doc.weeklyPlan) {
      const task = week.tasks.id(taskId);
      if (task) {
        task.completed = completed;
        task.completedAt = completed ? new Date() : null;
        found = true;
        break;
      }
    }

    if (!found) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
        data: null,
      });
    }

    await doc.save();

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: { roadmap: formatRoadmap(doc) },
    });
  } catch (error) {
    next(error);
  }
};
