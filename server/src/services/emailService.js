import nodemailer from "nodemailer";

let transporter = null;

const getClientUrl = () =>
  (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();

const getFrom = () =>
  process.env.EMAIL_FROM ||
  process.env.SMTP_USER ||
  "InterviewAI <no-reply@interviewai.local>";

export const isEmailConfigured = () => Boolean(process.env.SMTP_HOST?.trim());

const getTransporter = () => {
  if (!isEmailConfigured()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS;

    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port,
      secure,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }
  return transporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  const transport = getTransporter();

  if (!transport) {
    console.log(
      `[email:console] To: ${to} | Subject: ${subject}\n${text || html || ""}`
    );
    return { sent: false, logged: true };
  }

  try {
    await transport.sendMail({
      from: getFrom(),
      to,
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch (error) {
    console.error(`Email send failed for ${to}: ${error.message}`);
    return { sent: false, error: error.message };
  }
};

const wrapHtml = (title, body) =>
  `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
    <h2 style="color:#4f46e5;margin:0 0 16px;">${title}</h2>
    ${body}
    <p style="margin-top:24px;font-size:12px;color:#64748b;">InterviewAI</p>
  </div>`;

export const buildWelcomeEmail = (user) => {
  const url = getClientUrl();
  const subject = "Welcome to InterviewAI";
  const text = [
    `Hi ${user.name},`,
    "",
    "Welcome to InterviewAI. You can now practice mock interviews, track your progress, and review weak topics.",
    "",
    `Start here: ${url}/dashboard`,
    "",
    "You can turn off email notifications at any time in Settings.",
  ].join("\n");
  const html = wrapHtml(
    "Welcome to InterviewAI",
    `<p>Hi ${user.name},</p>
     <p>Welcome to InterviewAI. You can now practice mock interviews, track your progress, and review weak topics.</p>
     <p><a href="${url}/dashboard" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;">Open Dashboard</a></p>
     <p style="font-size:13px;color:#64748b;">You can turn off email notifications at any time in Settings.</p>`
  );
  return { subject, text, html };
};

export const buildWeeklySummaryEmail = (user, stats) => {
  const url = getClientUrl();
  const subject = "Your weekly InterviewAI summary";
  const lines = [
    `Interviews completed: ${stats.interviews}`,
    `Average score: ${stats.averageScore} / 10`,
    `XP earned this week: ${stats.weeklyXp}`,
    `Current streak: ${stats.currentStreak} days`,
    `Reviews due now: ${stats.dueReviews}`,
  ];
  const text = [
    `Hi ${user.name},`,
    "",
    "Here is your progress for the last 7 days:",
    ...lines.map((line) => `- ${line}`),
    "",
    `Continue here: ${url}/dashboard`,
    "",
    "To stop these emails, change your email preferences in Settings.",
  ].join("\n");
  const html = wrapHtml(
    "Your Weekly Summary",
    `<p>Hi ${user.name},</p>
     <p>Here is your progress for the last 7 days:</p>
     <ul>${lines.map((line) => `<li>${line}</li>`).join("")}</ul>
     <p><a href="${url}/dashboard" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;">Open Dashboard</a></p>
     <p style="font-size:13px;color:#64748b;">To stop these emails, change your email preferences in Settings.</p>`
  );
  return { subject, text, html };
};

export const buildReviewReminderEmail = (user, dueCount) => {
  const url = getClientUrl();
  const subject = `You have ${dueCount} question${dueCount === 1 ? "" : "s"} to review`;
  const text = [
    `Hi ${user.name},`,
    "",
    `You have ${dueCount} review item${dueCount === 1 ? "" : "s"} due today. Short reviews keep your weak topics strong.`,
    "",
    `Start review: ${url}/review`,
    "",
    "To stop these emails, change your email preferences in Settings.",
  ].join("\n");
  const html = wrapHtml(
    "Review Reminder",
    `<p>Hi ${user.name},</p>
     <p>You have <strong>${dueCount}</strong> review item${dueCount === 1 ? "" : "s"} due today. Short reviews keep your weak topics strong.</p>
     <p><a href="${url}/review" style="display:inline-block;background:#4f46e5;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;">Start Review</a></p>
     <p style="font-size:13px;color:#64748b;">To stop these emails, change your email preferences in Settings.</p>`
  );
  return { subject, text, html };
};

export const sendWelcomeEmail = (user) =>
  sendEmail({ to: user.email, ...buildWelcomeEmail(user) });

export const sendWeeklySummaryEmail = (user, stats) =>
  sendEmail({ to: user.email, ...buildWeeklySummaryEmail(user, stats) });

export const sendReviewReminderEmail = (user, dueCount) =>
  sendEmail({ to: user.email, ...buildReviewReminderEmail(user, dueCount) });
