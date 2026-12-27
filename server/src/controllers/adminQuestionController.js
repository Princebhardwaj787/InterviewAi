import Question from "../models/Question.js";
import { logAudit } from "../services/auditService.js";
import { parseCsv } from "../utils/csv.js";

const ROLES = ["frontend", "backend", "fullstack", "dsa", "hr"];
const DIFFICULTIES = ["easy", "medium", "hard"];
const TYPES = ["theory", "coding"];
const MAX_IMPORT_ROWS = 500;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanString = (value) => (typeof value === "string" ? value.trim() : "");

const cleanIdealPoints = (value) => {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[|;]/)
      : [];

  return list
    .map((point) => String(point ?? "").trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((point) => point.slice(0, 300));
};

const normalizeQuestion = (raw) => {
  const text = cleanString(raw?.text);
  const role = cleanString(raw?.role).toLowerCase();
  const difficulty = cleanString(raw?.difficulty).toLowerCase();
  const type = cleanString(raw?.type).toLowerCase() || "theory";
  const topic = cleanString(raw?.topic) || "General";
  const idealPoints = cleanIdealPoints(raw?.idealPoints);

  if (text.length < 10) {
    return { error: "Question text must be at least 10 characters" };
  }
  if (text.length > 1000) {
    return { error: "Question text cannot exceed 1000 characters" };
  }
  if (!ROLES.includes(role)) {
    return { error: `Role must be one of: ${ROLES.join(", ")}` };
  }
  if (!DIFFICULTIES.includes(difficulty)) {
    return { error: `Difficulty must be one of: ${DIFFICULTIES.join(", ")}` };
  }
  if (!TYPES.includes(type)) {
    return { error: `Type must be one of: ${TYPES.join(", ")}` };
  }
  if (topic.length > 80) {
    return { error: "Topic cannot exceed 80 characters" };
  }

  return { question: { text, role, difficulty, type, topic, idealPoints } };
};

export const listQuestions = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
    const filter = {};

    const role = cleanString(req.query.role).toLowerCase();
    const difficulty = cleanString(req.query.difficulty).toLowerCase();
    const type = cleanString(req.query.type).toLowerCase();
    const topic = cleanString(req.query.topic);
    const search = cleanString(req.query.search);

    if (ROLES.includes(role)) filter.role = role;
    if (DIFFICULTIES.includes(difficulty)) filter.difficulty = difficulty;
    if (TYPES.includes(type)) filter.type = type;
    if (topic) filter.topic = new RegExp(`^${escapeRegex(topic)}$`, "i");
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ text: pattern }, { topic: pattern }];
    }

    const [questions, total] = await Promise.all([
      Question.find(filter)
        .sort({ _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Question.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Questions retrieved successfully",
      data: {
        questions,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createQuestion = async (req, res, next) => {
  try {
    const normalized = normalizeQuestion(req.body);
    if (normalized.error) {
      return res
        .status(400)
        .json({ success: false, message: normalized.error, data: null });
    }

    const { question: data } = normalized;
    const duplicate = await Question.findOne({
      text: data.text,
      role: data.role,
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A question with this text already exists for this role",
        data: null,
      });
    }

    const question = await Question.create({ ...data, source: "admin" });
    await logAudit({
      req,
      action: "question.create",
      targetType: "Question",
      targetId: question._id,
      details: `Created ${data.role}/${data.difficulty} question`,
    });

    return res.status(201).json({
      success: true,
      message: "Question created successfully",
      data: { question },
    });
  } catch (error) {
    next(error);
  }
};

export const updateQuestion = async (req, res, next) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res
        .status(404)
        .json({ success: false, message: "Question not found", data: null });
    }

    const normalized = normalizeQuestion(req.body);
    if (normalized.error) {
      return res
        .status(400)
        .json({ success: false, message: normalized.error, data: null });
    }

    const { question: data } = normalized;
    const duplicate = await Question.findOne({
      text: data.text,
      role: data.role,
      _id: { $ne: question._id },
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: "A question with this text already exists for this role",
        data: null,
      });
    }

    question.set(data);
    await question.save();

    await logAudit({
      req,
      action: "question.update",
      targetType: "Question",
      targetId: question._id,
      details: `Updated ${data.role}/${data.difficulty} question`,
    });

    return res.status(200).json({
      success: true,
      message: "Question updated successfully",
      data: { question },
    });
  } catch (error) {
    next(error);
  }
};

export const deleteQuestion = async (req, res, next) => {
  try {
    const question = await Question.findByIdAndDelete(req.params.id);
    if (!question) {
      return res
        .status(404)
        .json({ success: false, message: "Question not found", data: null });
    }

    await logAudit({
      req,
      action: "question.delete",
      targetType: "Question",
      targetId: question._id,
      details: `Deleted ${question.role}/${question.difficulty} question`,
    });

    return res.status(200).json({
      success: true,
      message: "Question deleted successfully",
      data: { id: question._id },
    });
  } catch (error) {
    next(error);
  }
};

const parseImportRows = (body) => {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && Array.isArray(body.questions)) {
    return body.questions;
  }

  const raw =
    typeof body === "string"
      ? body
      : typeof body?.content === "string"
        ? body.content
        : typeof body?.data === "string"
          ? body.data
          : "";
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    const rows = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
        ? parsed.questions
        : null;
    if (!rows) {
      throw new Error(
        "JSON must be an array of questions or an object with a questions array"
      );
    }
    return rows;
  }

  const table = parseCsv(trimmed);
  if (table.length < 2) return [];

  const header = table[0].map((cell) => cell.trim().toLowerCase());
  return table.slice(1).map((cells) => {
    const item = {};
    header.forEach((key, index) => {
      item[key] = cells[index] ?? "";
    });
    return item;
  });
};

export const importQuestions = async (req, res, next) => {
  try {
    let rows;
    try {
      rows = parseImportRows(req.body);
    } catch (parseError) {
      return res.status(400).json({
        success: false,
        message: `Could not parse import data: ${parseError.message}`,
        data: null,
      });
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No question rows found in the import data",
        data: null,
      });
    }

    if (rows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        success: false,
        message: `Import is limited to ${MAX_IMPORT_ROWS} rows per request`,
        data: null,
      });
    }

    const valid = [];
    const errors = [];

    rows.forEach((row, index) => {
      const normalized = normalizeQuestion(row);
      if (normalized.error) {
        errors.push({ row: index + 1, message: normalized.error });
      } else {
        valid.push(normalized.question);
      }
    });

    if (valid.length === 0) {
      return res.status(400).json({
        success: false,
        message: `No valid questions found. ${errors.length} row(s) had errors.`,
        data: { imported: 0, skipped: 0, errors },
      });
    }

    const ops = valid.map((question) => ({
      updateOne: {
        filter: { text: question.text, role: question.role },
        update: { $setOnInsert: { ...question, source: "admin" } },
        upsert: true,
      },
    }));

    const result = await Question.bulkWrite(ops, { ordered: false });
    const imported = result.upsertedCount || 0;
    const skipped = valid.length - imported;

    await logAudit({
      req,
      action: "question.import",
      targetType: "Question",
      details: `Imported ${imported} question(s), skipped ${skipped} duplicate(s), ${errors.length} error(s)`,
    });

    return res.status(201).json({
      success: true,
      message: `Imported ${imported} question(s)`,
      data: {
        imported,
        skipped,
        totalRows: rows.length,
        errors,
      },
    });
  } catch (error) {
    next(error);
  }
};
