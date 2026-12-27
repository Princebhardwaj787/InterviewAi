import PDFDocument from "pdfkit";

const MARGIN = 50;

const COLOR = {
  dark: "#0f172a",
  muted: "#64748b",
  line: "#cbd5e1",
  accent: "#4f46e5",
  good: "#059669",
  warn: "#d97706",
  bad: "#dc2626",
};

const safe = (value) =>
  String(value ?? "")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "?");

const truncate = (text, max) => {
  const clean = safe(text).trim();
  return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean;
};

const scoreColor = (score) =>
  score >= 7.5 ? COLOR.good : score >= 5 ? COLOR.warn : COLOR.bad;

const ensureSpace = (doc, needed) => {
  const bottom = doc.page.height - doc.page.margins.bottom;
  if (doc.y + needed > bottom) {
    doc.addPage();
  }
};

const writeBullets = (doc, label, items) => {
  if (!Array.isArray(items) || items.length === 0) return;

  doc
    .font("Helvetica-Bold")
    .fontSize(9)
    .fillColor(COLOR.muted)
    .text(safe(label).toUpperCase());
  doc.moveDown(0.15);
  doc.font("Helvetica").fontSize(10).fillColor(COLOR.dark);

  for (const item of items) {
    doc.text(`- ${truncate(item, 300)}`, {
      indent: 10,
      lineGap: 2,
      width: doc.page.width - MARGIN * 2 - 10,
    });
  }
  doc.x = MARGIN;
  doc.moveDown(0.4);
};

export const streamInterviewReportPdf = (res, { user, interview, items }) => {
  const doc = new PDFDocument({
    size: "A4",
    margin: MARGIN,
    info: { Title: "InterviewAI Interview Report" },
  });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="interview-report-${interview._id}.pdf"`
  );

  doc.on("error", (error) => {
    console.error(`PDF generation failed: ${error.message}`);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: "Could not generate the PDF report",
        data: null,
      });
    } else {
      res.end();
    }
  });

  doc.pipe(res);

  doc
    .font("Helvetica-Bold")
    .fontSize(20)
    .fillColor(COLOR.accent)
    .text("InterviewAI");
  doc.font("Helvetica").fontSize(10).fillColor(COLOR.muted).text("Interview Report");
  doc.moveDown(0.8);

  doc
    .font("Helvetica-Bold")
    .fontSize(16)
    .fillColor(COLOR.dark)
    .text(safe(`Candidate: ${user.name}`));
  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor(COLOR.muted)
    .text(
      safe(
        `Role: ${interview.role}  |  Difficulty: ${interview.difficulty}  |  Questions: ${items.length}`
      )
    );

  const dateText = interview.completedAt
    ? new Date(interview.completedAt).toLocaleString()
    : new Date(interview.createdAt).toLocaleString();
  doc.text(safe(`Date: ${dateText}`));
  doc.moveDown(0.8);

  const overallScore =
    typeof interview.overallScore === "number" ? interview.overallScore : 0;
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor(scoreColor(overallScore))
    .text(safe(`Overall Score: ${overallScore.toFixed(1)} / 10`));
  doc.moveDown(0.4);

  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(doc.page.width - MARGIN, doc.y)
    .strokeColor(COLOR.line)
    .stroke();
  doc.moveDown(0.8);

  items.forEach((item, index) => {
    ensureSpace(doc, 130);

    const { question, answer } = item;
    const evaluation = answer?.evaluation || null;

    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor(COLOR.accent)
      .text(
        safe(
          `Q${index + 1}. ${question.topic || "Question"} (${question.type || "theory"})`
        ),
        { width: doc.page.width - MARGIN * 2 }
      );
    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor(COLOR.dark)
      .text(safe(question.text), {
        lineGap: 2,
        width: doc.page.width - MARGIN * 2,
      });
    doc.moveDown(0.3);

    if (evaluation) {
      const score = Number(evaluation.score) || 0;
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(scoreColor(score))
        .text(
          safe(
            `Score: ${score.toFixed(1)} / 10  |  Clarity: ${(
              Number(evaluation.clarity) || 0
            ).toFixed(1)}  |  Technical Depth: ${(
              Number(evaluation.technicalDepth) || 0
            ).toFixed(1)}`
          )
        );
      doc.moveDown(0.3);
    }

    doc
      .font("Helvetica-Bold")
      .fontSize(9)
      .fillColor(COLOR.muted)
      .text("YOUR ANSWER");
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor(COLOR.dark)
      .text(truncate(answer?.answerText || "No answer submitted.", 1500), {
        lineGap: 2,
        width: doc.page.width - MARGIN * 2,
      });
    doc.moveDown(0.4);

    if (evaluation) {
      writeBullets(doc, "Strengths", evaluation.strengths);
      writeBullets(doc, "Improvements", evaluation.improvements);

      ensureSpace(doc, 60);
      doc
        .font("Helvetica-Bold")
        .fontSize(9)
        .fillColor(COLOR.muted)
        .text("IDEAL ANSWER");
      doc
        .font("Helvetica")
        .fontSize(10)
        .fillColor(COLOR.dark)
        .text(truncate(evaluation.idealAnswer || "", 1500), {
          lineGap: 2,
          width: doc.page.width - MARGIN * 2,
        });
      doc.moveDown(0.5);
    } else {
      doc
        .font("Helvetica")
        .fontSize(9)
        .fillColor(COLOR.muted)
        .text("No evaluation available for this question.");
      doc.moveDown(0.5);
    }

    if (index < items.length - 1) {
      doc
        .moveTo(MARGIN, doc.y)
        .lineTo(doc.page.width - MARGIN, doc.y)
        .strokeColor(COLOR.line)
        .stroke();
      doc.moveDown(0.6);
    }
  });

  doc.end();
};
