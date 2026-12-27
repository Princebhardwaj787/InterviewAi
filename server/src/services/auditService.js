import AuditLog from "../models/AuditLog.js";

export const logAudit = async ({
  req,
  action,
  targetType = "",
  targetId = "",
  details = "",
}) => {
  try {
    const detailText =
      typeof details === "string" ? details : JSON.stringify(details || "");

    await AuditLog.create({
      actor: req.user?._id,
      actorEmail: req.user?.email || "",
      action,
      targetType,
      targetId: String(targetId || ""),
      details: detailText.slice(0, 1000),
    });
  } catch (error) {
    console.warn(`Audit log failed: ${error.message}`);
  }
};
